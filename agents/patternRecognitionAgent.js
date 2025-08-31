const { Agent } = require('./agent');

class PatternRecognitionAgent extends Agent {
  constructor(id) {
    super(id, 'Pattern Recognition Agent', 'Chart Patterns');
  }

  makeDecision(symbol, historicalData, currentQuote) {
    try {
      if (!historicalData || historicalData.length < 10) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.4, 
          reason: 'Insufficient data for pattern recognition'
        };
      }

      // Validate that we have valid close prices
      const validData = historicalData.filter(day => 
        day && day.close !== undefined && day.close !== null
      );
      
      if (validData.length < 10) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.4, 
          reason: 'Insufficient valid data for pattern recognition'
        };
      }

      // Extract prices for pattern analysis
      const prices = validData.map(day => day.close);
      
      // Detect patterns
      const supportResistance = this.findSupportResistance(prices);
      const movingAverageCrossover = this.detectMovingAverageCrossover(prices);
      const doubleTopBottom = this.detectDoubleTopBottom(prices);
      const headAndShoulders = this.detectHeadAndShoulders(prices);
      
      // Combine pattern signals
      let signals = [];
      
      if (movingAverageCrossover.signal !== 'HOLD') {
        signals.push({
          pattern: 'Moving Average Crossover',
          signal: movingAverageCrossover.signal,
          confidence: movingAverageCrossover.confidence * 0.8
        });
      }
      
      if (doubleTopBottom.signal !== 'HOLD') {
        signals.push({
          pattern: doubleTopBottom.pattern,
          signal: doubleTopBottom.signal,
          confidence: doubleTopBottom.confidence * 0.9
        });
      }
      
      if (headAndShoulders.signal !== 'HOLD') {
        signals.push({
          pattern: headAndShoulders.pattern,
          signal: headAndShoulders.signal,
          confidence: headAndShoulders.confidence * 0.95
        });
      }
      
      // Determine final action based on pattern signals
      if (signals.length === 0) {
        return {
          agent: this.name,
          action: 'HOLD',
          confidence: 0.5,
          reason: 'No significant chart patterns detected',
          patterns: signals
        };
      }
      
      // Weight signals by confidence
      let buyScore = 0;
      let sellScore = 0;
      let totalWeight = 0;
      
      signals.forEach(signal => {
        const weight = signal.confidence;
        if (signal.signal === 'BUY') {
          buyScore += weight;
        } else if (signal.signal === 'SELL') {
          sellScore += weight;
        }
        totalWeight += weight;
      });
      
      // Normalize scores
      buyScore = buyScore / totalWeight;
      sellScore = sellScore / totalWeight;
      
      // Determine action
      let action = 'HOLD';
      let confidence = 0.5;
      let reason = 'Mixed pattern signals';
      
      if (buyScore > sellScore && buyScore > 0.5) {
        action = 'BUY';
        confidence = Math.min(0.9, buyScore + 0.3);
        reason = `Bullish pattern signals detected: ${signals.filter(s => s.signal === 'BUY').map(s => s.pattern).join(', ')}`;
      } else if (sellScore > buyScore && sellScore > 0.5) {
        action = 'SELL';
        confidence = Math.min(0.9, sellScore + 0.3);
        reason = `Bearish pattern signals detected: ${signals.filter(s => s.signal === 'SELL').map(s => s.pattern).join(', ')}`;
      }
      
      return {
        agent: this.name,
        action,
        confidence: isNaN(confidence) ? 0.5 : confidence,
        reason,
        patterns: signals
      };
    } catch (error) {
      console.error('Error in PatternRecognitionAgent:', error);
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.1, 
        reason: 'Error in pattern recognition',
        error: error.message
      };
    }
  }

  findSupportResistance(prices) {
    if (prices.length < 5) return { support: null, resistance: null };
    
    const recentPrices = prices.slice(-20); // Look at last 20 prices
    const min = Math.min(...recentPrices);
    const max = Math.max(...recentPrices);
    
    // Simple support/resistance detection
    const support = min;
    const resistance = max;
    
    return { support, resistance };
  }

  detectMovingAverageCrossover(prices) {
    if (prices.length < 10) return { signal: 'HOLD', confidence: 0 };
    
    // Calculate short-term (5-period) and long-term (20-period) moving averages
    const sma5 = this.calculateSMA(prices, 5);
    const sma20 = this.calculateSMA(prices, Math.min(20, prices.length));
    
    if (isNaN(sma5) || isNaN(sma20)) return { signal: 'HOLD', confidence: 0 };
    
    // Check for crossover
    const prevSma5 = this.calculateSMA(prices.slice(0, -1), 5);
    const prevSma20 = this.calculateSMA(prices.slice(0, -1), Math.min(20, prices.length - 1));
    
    if (isNaN(prevSma5) || isNaN(prevSma20)) return { signal: 'HOLD', confidence: 0 };
    
    // Bullish crossover: short-term MA crosses above long-term MA
    if (prevSma5 <= prevSma20 && sma5 > sma20) {
      const confidence = Math.min(0.8, Math.abs(sma5 - sma20) / sma20 * 5);
      return {
        signal: 'BUY',
        confidence: isNaN(confidence) ? 0.6 : confidence,
        pattern: 'Bullish Moving Average Crossover'
      };
    }
    
    // Bearish crossover: short-term MA crosses below long-term MA
    if (prevSma5 >= prevSma20 && sma5 < sma20) {
      const confidence = Math.min(0.8, Math.abs(sma5 - sma20) / sma20 * 5);
      return {
        signal: 'SELL',
        confidence: isNaN(confidence) ? 0.6 : confidence,
        pattern: 'Bearish Moving Average Crossover'
      };
    }
    
    return { signal: 'HOLD', confidence: 0 };
  }

  detectDoubleTopBottom(prices) {
    if (prices.length < 15) return { signal: 'HOLD', confidence: 0 };
    
    const recentPrices = prices.slice(-15);
    const maxPrice = Math.max(...recentPrices);
    const minPrice = Math.min(...recentPrices);
    
    // Find peaks and troughs
    const peaks = [];
    const troughs = [];
    
    for (let i = 1; i < recentPrices.length - 1; i++) {
      // Check for peak
      if (recentPrices[i] > recentPrices[i-1] && recentPrices[i] > recentPrices[i+1]) {
        peaks.push({ index: i, price: recentPrices[i] });
      }
      // Check for trough
      if (recentPrices[i] < recentPrices[i-1] && recentPrices[i] < recentPrices[i+1]) {
        troughs.push({ index: i, price: recentPrices[i] });
      }
    }
    
    // Check for double top (two peaks at similar levels)
    if (peaks.length >= 2) {
      const firstPeak = peaks[0];
      const secondPeak = peaks[peaks.length - 1];
      
      // Check if peaks are within 3% of each other
      const priceDiff = Math.abs(firstPeak.price - secondPeak.price) / firstPeak.price;
      
      if (priceDiff < 0.03) {
        // Check if there's a breakdown after the second peak
        const afterSecondPeak = recentPrices.slice(secondPeak.index + 1);
        const lowestAfter = Math.min(...afterSecondPeak);
        
        // If price has dropped significantly after second peak
        const breakdown = (secondPeak.price - lowestAfter) / secondPeak.price;
        
        if (breakdown > 0.02) { // 2% breakdown
          return {
            signal: 'SELL',
            confidence: Math.min(0.85, breakdown * 20),
            pattern: 'Double Top'
          };
        }
      }
    }
    
    // Check for double bottom (two troughs at similar levels)
    if (troughs.length >= 2) {
      const firstTrough = troughs[0];
      const secondTrough = troughs[troughs.length - 1];
      
      // Check if troughs are within 3% of each other
      const priceDiff = Math.abs(firstTrough.price - secondTrough.price) / firstTrough.price;
      
      if (priceDiff < 0.03) {
        // Check if there's a breakout after the second trough
        const afterSecondTrough = recentPrices.slice(secondTrough.index + 1);
        const highestAfter = Math.max(...afterSecondTrough);
        
        // If price has risen significantly after second trough
        const breakout = (highestAfter - secondTrough.price) / secondTrough.price;
        
        if (breakout > 0.02) { // 2% breakout
          return {
            signal: 'BUY',
            confidence: Math.min(0.85, breakout * 20),
            pattern: 'Double Bottom'
          };
        }
      }
    }
    
    return { signal: 'HOLD', confidence: 0 };
  }

  detectHeadAndShoulders(prices) {
    if (prices.length < 20) return { signal: 'HOLD', confidence: 0 };
    
    const recentPrices = prices.slice(-20);
    
    // Find peaks
    const peaks = [];
    for (let i = 1; i < recentPrices.length - 1; i++) {
      if (recentPrices[i] > recentPrices[i-1] && recentPrices[i] > recentPrices[i+1]) {
        peaks.push({ index: i, price: recentPrices[i] });
      }
    }
    
    // Need at least 3 peaks for head and shoulders
    if (peaks.length < 3) return { signal: 'HOLD', confidence: 0 };
    
    // Check for head and shoulders pattern
    const firstPeak = peaks[0];
    const head = peaks.reduce((max, peak) => peak.price > max.price ? peak : max, peaks[0]);
    const lastPeak = peaks[peaks.length - 1];
    
    // Check if head is significantly higher than shoulders
    const leftShoulderHeight = firstPeak.price;
    const rightShoulderHeight = lastPeak.price;
    const headHeight = head.price;
    
    const leftShoulderDiff = (headHeight - leftShoulderHeight) / leftShoulderHeight;
    const rightShoulderDiff = (headHeight - rightShoulderHeight) / rightShoulderHeight;
    
    // Both shoulders should be lower than head
    if (leftShoulderDiff > 0.02 && rightShoulderDiff > 0.02) {
      // Check for neckline break (support level connecting the troughs)
      const troughs = [];
      for (let i = 1; i < recentPrices.length - 1; i++) {
        if (recentPrices[i] < recentPrices[i-1] && recentPrices[i] < recentPrices[i+1]) {
          troughs.push({ index: i, price: recentPrices[i] });
        }
      }
      
      if (troughs.length >= 2) {
        const neckline = (troughs[0].price + troughs[troughs.length - 1].price) / 2;
        
        // Check if price has broken below neckline
        const currentPrice = recentPrices[recentPrices.length - 1];
        const necklineBreak = (neckline - currentPrice) / neckline;
        
        if (necklineBreak > 0.01) { // 1% neckline break
          return {
            signal: 'SELL',
            confidence: Math.min(0.9, necklineBreak * 30),
            pattern: 'Head and Shoulders'
          };
        }
      }
    }
    
    // Check for inverse head and shoulders (bullish)
    const troughs = [];
    for (let i = 1; i < recentPrices.length - 1; i++) {
      if (recentPrices[i] < recentPrices[i-1] && recentPrices[i] < recentPrices[i+1]) {
        troughs.push({ index: i, price: recentPrices[i] });
      }
    }
    
    if (troughs.length >= 3) {
      const firstTrough = troughs[0];
      const head = troughs.reduce((min, trough) => trough.price < min.price ? trough : min, troughs[0]);
      const lastTrough = troughs[troughs.length - 1];
      
      // Check if head is significantly lower than shoulders
      const leftShoulderDepth = firstTrough.price;
      const rightShoulderDepth = lastTrough.price;
      const headDepth = head.price;
      
      const leftShoulderDiff = (leftShoulderDepth - headDepth) / leftShoulderDepth;
      const rightShoulderDiff = (rightShoulderDepth - headDepth) / rightShoulderDepth;
      
      // Both shoulders should be higher than head (inverted)
      if (leftShoulderDiff > 0.02 && rightShoulderDiff > 0.02) {
        // Check for neckline break (resistance level connecting the peaks)
        if (peaks.length >= 2) {
          const neckline = (peaks[0].price + peaks[peaks.length - 1].price) / 2;
          
          // Check if price has broken above neckline
          const currentPrice = recentPrices[recentPrices.length - 1];
          const necklineBreak = (currentPrice - neckline) / neckline;
          
          if (necklineBreak > 0.01) { // 1% neckline break
            return {
              signal: 'BUY',
              confidence: Math.min(0.9, necklineBreak * 30),
              pattern: 'Inverse Head and Shoulders'
            };
          }
        }
      }
    }
    
    return { signal: 'HOLD', confidence: 0 };
  }

  calculateSMA(prices, period) {
    if (prices.length < period || period <= 0) {
      return prices.length > 0 ? prices[prices.length - 1] : 0;
    }
    
    const sum = prices.slice(-period).reduce((acc, price) => {
      return acc + (isNaN(price) ? 0 : price);
    }, 0);
    return sum / period;
  }
}

module.exports = { PatternRecognitionAgent };