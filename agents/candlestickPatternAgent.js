const { Agent } = require('./agent');

class CandlestickPatternAgent extends Agent {
  constructor(id) {
    super(id, 'Candlestick Pattern Agent', 'Candlestick Patterns');
  }

  makeDecision(symbol, historicalData, currentQuote) {
    try {
      if (!historicalData || historicalData.length < 5) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.3, 
          reason: 'Insufficient data for candlestick pattern analysis'
        };
      }

      // Validate that we have valid OHLC data
      const validData = historicalData.filter(day => 
        day && day.open !== undefined && day.open !== null &&
        day.high !== undefined && day.high !== null &&
        day.low !== undefined && day.low !== null &&
        day.close !== undefined && day.close !== null
      );
      
      if (validData.length < 5) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.3, 
          reason: 'Insufficient valid OHLC data for candlestick pattern analysis'
        };
      }

      // Get recent candles (last 5 days)
      const recentCandles = validData.slice(-5);
      
      // Identify candlestick patterns
      const patterns = this.identifyPatterns(recentCandles);
      
      // Determine action based on identified patterns
      let action = 'HOLD';
      let confidence = 0.5;
      let reason = 'No significant candlestick patterns detected';
      
      // Check for bullish patterns
      const bullishPatterns = patterns.filter(p => p.bullish);
      const bearishPatterns = patterns.filter(p => p.bearish);
      
      if (bullishPatterns.length > 0) {
        action = 'BUY';
        // Confidence based on number and strength of patterns
        const totalStrength = bullishPatterns.reduce((sum, p) => sum + p.strength, 0);
        confidence = Math.min(0.9, 0.6 + (totalStrength / bullishPatterns.length) * 0.3);
        
        const patternNames = bullishPatterns.map(p => p.name);
        reason = `Bullish candlestick pattern(s) detected: ${patternNames.join(', ')}`;
      } 
      else if (bearishPatterns.length > 0) {
        action = 'SELL';
        // Confidence based on number and strength of patterns
        const totalStrength = bearishPatterns.reduce((sum, p) => sum + p.strength, 0);
        confidence = Math.min(0.9, 0.6 + (totalStrength / bearishPatterns.length) * 0.3);
        
        const patternNames = bearishPatterns.map(p => p.name);
        reason = `Bearish candlestick pattern(s) detected: ${patternNames.join(', ')}`;
      }
      
      // If we have conflicting patterns, reduce confidence
      if (bullishPatterns.length > 0 && bearishPatterns.length > 0) {
        confidence = Math.min(0.7, confidence * 0.8);
        reason += ' (Conflicting patterns detected - reduced confidence)';
      }
      
      return {
        agent: this.name,
        action,
        confidence: isNaN(confidence) ? 0.5 : confidence,
        reason,
        patterns: patterns
      };
    } catch (error) {
      console.error('Error in CandlestickPatternAgent:', error);
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.1, 
        reason: 'Error in candlestick pattern analysis',
        error: error.message
      };
    }
  }

  identifyPatterns(candles) {
    const patterns = [];
    
    // Check for single candle patterns
    for (let i = 0; i < candles.length; i++) {
      const candle = candles[i];
      const singlePatterns = this.identifySingleCandlePatterns(candle);
      patterns.push(...singlePatterns);
    }
    
    // Check for two-candle patterns
    for (let i = 1; i < candles.length; i++) {
      const current = candles[i];
      const previous = candles[i-1];
      const twoCandlePatterns = this.identifyTwoCandlePatterns(current, previous);
      patterns.push(...twoCandlePatterns);
    }
    
    // Check for three-candle patterns
    for (let i = 2; i < candles.length; i++) {
      const current = candles[i];
      const middle = candles[i-1];
      const previous = candles[i-2];
      const threeCandlePatterns = this.identifyThreeCandlePatterns(current, middle, previous);
      patterns.push(...threeCandlePatterns);
    }
    
    return patterns;
  }

  identifySingleCandlePatterns(candle) {
    const patterns = [];
    const { open, high, low, close } = candle;
    
    // Calculate candle properties
    const body = Math.abs(close - open);
    const upperWick = high - Math.max(open, close);
    const lowerWick = Math.min(open, close) - low;
    const range = high - low;
    
    // Avoid division by zero
    if (range === 0) return patterns;
    
    const bodyRatio = body / range;
    const upperWickRatio = upperWick / range;
    const lowerWickRatio = lowerWick / range;
    
    // Hammer (bullish)
    if (bodyRatio < 0.3 && lowerWickRatio > 0.6 && upperWickRatio < 0.2) {
      patterns.push({
        name: 'Hammer',
        bullish: true,
        bearish: false,
        strength: 0.7,
        description: 'Bullish reversal pattern with long lower wick'
      });
    }
    
    // Inverted Hammer (bullish)
    if (bodyRatio < 0.3 && upperWickRatio > 0.6 && lowerWickRatio < 0.2) {
      patterns.push({
        name: 'Inverted Hammer',
        bullish: true,
        bearish: false,
        strength: 0.6,
        description: 'Bullish reversal pattern with long upper wick'
      });
    }
    
    // Shooting Star (bearish)
    if (bodyRatio < 0.3 && upperWickRatio > 0.6 && lowerWickRatio < 0.2 && close < open) {
      patterns.push({
        name: 'Shooting Star',
        bullish: false,
        bearish: true,
        strength: 0.7,
        description: 'Bearish reversal pattern with long upper wick'
      });
    }
    
    // Hanging Man (bearish)
    if (bodyRatio < 0.3 && lowerWickRatio > 0.6 && upperWickRatio < 0.2 && close < open) {
      patterns.push({
        name: 'Hanging Man',
        bullish: false,
        bearish: true,
        strength: 0.6,
        description: 'Bearish reversal pattern with long lower wick'
      });
    }
    
    // Doji (neutral)
    if (bodyRatio < 0.1) {
      patterns.push({
        name: 'Doji',
        bullish: false,
        bearish: false,
        strength: 0.3,
        description: 'Indecision pattern with no body'
      });
    }
    
    // Marubozu (strong trend continuation)
    if (bodyRatio > 0.9) {
      if (close > open) {
        patterns.push({
          name: 'Bullish Marubozu',
          bullish: true,
          bearish: false,
          strength: 0.8,
          description: 'Strong bullish momentum with no wicks'
        });
      } else {
        patterns.push({
          name: 'Bearish Marubozu',
          bullish: false,
          bearish: true,
          strength: 0.8,
          description: 'Strong bearish momentum with no wicks'
        });
      }
    }
    
    return patterns;
  }

  identifyTwoCandlePatterns(current, previous) {
    const patterns = [];
    
    const { open: currOpen, high: currHigh, low: currLow, close: currClose } = current;
    const { open: prevOpen, high: prevHigh, low: prevLow, close: prevClose } = previous;
    
    // Engulfing patterns
    const currBody = Math.abs(currClose - currOpen);
    const prevBody = Math.abs(prevClose - prevOpen);
    
    // Bullish Engulfing
    if (prevClose < prevOpen && currClose > currOpen && 
        currOpen < prevClose && currClose > prevOpen &&
        currBody > prevBody) {
      patterns.push({
        name: 'Bullish Engulfing',
        bullish: true,
        bearish: false,
        strength: 0.8,
        description: 'Bullish reversal pattern where current candle engulfs previous'
      });
    }
    
    // Bearish Engulfing
    if (prevClose > prevOpen && currClose < currOpen && 
        currOpen > prevClose && currClose < prevOpen &&
        currBody > prevBody) {
      patterns.push({
        name: 'Bearish Engulfing',
        bullish: false,
        bearish: true,
        strength: 0.8,
        description: 'Bearish reversal pattern where current candle engulfs previous'
      });
    }
    
    // Tweezer Tops
    if (prevClose > prevOpen && currClose < currOpen &&
        Math.abs(prevHigh - currHigh) / prevHigh < 0.01) { // Within 1%
      patterns.push({
        name: 'Tweezer Tops',
        bullish: false,
        bearish: true,
        strength: 0.6,
        description: 'Bearish pattern with matching highs'
      });
    }
    
    // Tweezer Bottoms
    if (prevClose < prevOpen && currClose > currOpen &&
        Math.abs(prevLow - currLow) / prevLow < 0.01) { // Within 1%
      patterns.push({
        name: 'Tweezer Bottoms',
        bullish: true,
        bearish: false,
        strength: 0.6,
        description: 'Bullish pattern with matching lows'
      });
    }
    
    return patterns;
  }

  identifyThreeCandlePatterns(current, middle, previous) {
    const patterns = [];
    
    const { open: currOpen, high: currHigh, low: currLow, close: currClose } = current;
    const { open: midOpen, high: midHigh, low: midLow, close: midClose } = middle;
    const { open: prevOpen, high: prevHigh, low: prevLow, close: prevClose } = previous;
    
    // Morning Star (bullish)
    if (prevClose < prevOpen && // Large bearish candle
        Math.abs(midClose - midOpen) < Math.abs(prevClose - prevOpen) * 0.5 && // Small candle
        currClose > currOpen && currClose > prevClose) { // Large bullish candle
      patterns.push({
        name: 'Morning Star',
        bullish: true,
        bearish: false,
        strength: 0.9,
        description: 'Strong bullish reversal pattern'
      });
    }
    
    // Evening Star (bearish)
    if (prevClose > prevOpen && // Large bullish candle
        Math.abs(midClose - midOpen) < Math.abs(prevClose - prevOpen) * 0.5 && // Small candle
        currClose < currOpen && currClose < prevClose) { // Large bearish candle
      patterns.push({
        name: 'Evening Star',
        bullish: false,
        bearish: true,
        strength: 0.9,
        description: 'Strong bearish reversal pattern'
      });
    }
    
    // Three White Soldiers (bullish)
    if (prevClose > prevOpen && midClose > midOpen && currClose > currOpen &&
        prevClose > prevOpen * 1.01 && // Increasing closes
        midClose > prevClose * 1.01 &&
        currClose > midClose * 1.01) {
      patterns.push({
        name: 'Three White Soldiers',
        bullish: true,
        bearish: false,
        strength: 0.85,
        description: 'Strong bullish continuation pattern'
      });
    }
    
    // Three Black Crows (bearish)
    if (prevClose < prevOpen && midClose < midOpen && currClose < currOpen &&
        prevClose < prevOpen * 0.99 && // Decreasing closes
        midClose < prevClose * 0.99 &&
        currClose < midClose * 0.99) {
      patterns.push({
        name: 'Three Black Crows',
        bullish: false,
        bearish: true,
        strength: 0.85,
        description: 'Strong bearish continuation pattern'
      });
    }
    
    return patterns;
  }
}

module.exports = { CandlestickPatternAgent };