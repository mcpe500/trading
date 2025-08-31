const { Agent } = require('../agent');

class MomentumDivergenceAgent extends Agent {
  constructor(id) {
    super(id, 'Momentum Divergence Agent', 'Momentum & Divergence Analysis');
  }

  makeDecision(symbol, historicalData, currentQuote) {
    try {
      if (!historicalData || historicalData.length < 15) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.5, 
          reason: 'Insufficient data for momentum/divergence analysis'
        };
      }

      // Validate that we have valid data
      const validData = historicalData.filter(day => 
        day && day.close !== undefined && day.close !== null &&
        day.volume !== undefined && day.volume !== null
      );
      
      if (validData.length < 15) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.5, 
          reason: 'Insufficient valid data'
        };
      }

      // Calculate momentum indicators
      const prices = validData.map(day => day.close);
      const volumes = validData.map(day => day.volume);
      
      // Calculate RSI
      const rsiPeriod = Math.min(14, prices.length - 1);
      const rsi = rsiPeriod > 0 ? this.calculateRSI(prices, rsiPeriod) : 50;
      
      // Calculate MACD
      const macd = this.calculateMACD(prices);
      
      // Calculate price momentum (20-day)
      const priceMomentum = this.calculateMomentum(prices, Math.min(20, prices.length - 1));
      
      // Calculate volume momentum (10-day)
      const volumeMomentum = this.calculateMomentum(volumes, Math.min(10, volumes.length - 1));
      
      // Calculate current price
      const currentPrice = currentQuote && currentQuote.price !== undefined ? 
        currentQuote.price : prices[prices.length - 1];
      
      // Look for divergences (last 10 periods)
      const divergence = this.detectDivergence(validData.slice(-10));
      
      // Decision logic based on momentum and divergence
      let action = 'HOLD';
      let confidence = 0.5;
      let reason = '';
      
      // Regular momentum signals
      if (rsi > 70 && macd.histogram < 0) {
        action = 'SELL';
        confidence = 0.8;
        reason = 'RSI overbought with bearish MACD histogram';
      } else if (rsi < 30 && macd.histogram > 0) {
        action = 'BUY';
        confidence = 0.8;
        reason = 'RSI oversold with bullish MACD histogram';
      } else if (priceMomentum > 5 && volumeMomentum > 5) {
        action = 'BUY';
        confidence = Math.min(0.85, (priceMomentum + volumeMomentum) / 20);
        reason = 'Strong positive momentum in price and volume';
      } else if (priceMomentum < -5 && volumeMomentum > 5) {
        // Price declining but volume increasing (accumulation)
        action = 'BUY';
        confidence = 0.7;
        reason = 'Price declining with increasing volume (accumulation)';
      } else if (priceMomentum > 5 && volumeMomentum < -5) {
        // Price rising but volume declining (distribution)
        action = 'SELL';
        confidence = 0.7;
        reason = 'Price rising with declining volume (distribution)';
      } else if (priceMomentum < -5 && volumeMomentum < -5) {
        action = 'SELL';
        confidence = Math.min(0.85, (Math.abs(priceMomentum) + Math.abs(volumeMomentum)) / 20);
        reason = 'Strong negative momentum in price and volume';
      }
      // Divergence signals
      else if (divergence.type === 'bullish' && rsi < 50) {
        action = 'BUY';
        confidence = Math.min(0.9, 0.5 + (divergence.strength / 2));
        reason = 'Bullish divergence detected';
      } else if (divergence.type === 'bearish' && rsi > 50) {
        action = 'SELL';
        confidence = Math.min(0.9, 0.5 + (divergence.strength / 2));
        reason = 'Bearish divergence detected';
      } else {
        reason = 'No significant momentum or divergence signals detected';
      }
      
      return {
        agent: this.name,
        action,
        confidence: isNaN(confidence) ? 0.5 : confidence,
        reason,
        indicators: {
          rsi: isNaN(rsi) ? 50 : rsi,
          macd: {
            line: isNaN(macd.line) ? 0 : macd.line,
            signal: isNaN(macd.signal) ? 0 : macd.signal,
            histogram: isNaN(macd.histogram) ? 0 : macd.histogram
          },
          priceMomentum: isNaN(priceMomentum) ? 0 : priceMomentum,
          volumeMomentum: isNaN(volumeMomentum) ? 0 : volumeMomentum,
          divergence: {
            type: divergence.type,
            strength: divergence.strength
          }
        }
      };
    } catch (error) {
      console.error('Error in MomentumDivergenceAgent:', error);
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.1, 
        reason: 'Error in momentum/divergence analysis',
        error: error.message
      };
    }
  }

  calculateRSI(prices, period) {
    if (prices.length < period + 1 || period <= 0) return 50;
    
    let gains = 0;
    let losses = 0;
    
    for (let i = prices.length - period; i < prices.length; i++) {
      if (i <= 0) continue;
      
      const current = prices[i];
      const previous = prices[i - 1];
      
      if (isNaN(current) || isNaN(previous)) continue;
      
      const difference = current - previous;
      if (difference >= 0) {
        gains += difference;
      } else {
        losses -= difference;
      }
    }
    
    const avgGain = gains / period;
    const avgLoss = losses / period;
    
    if (avgLoss === 0) return 100;
    if (isNaN(avgGain) || isNaN(avgLoss)) return 50;
    
    const rs = avgGain / avgLoss;
    return 100 - (100 / (1 + rs));
  }

  calculateMACD(prices) {
    if (!prices || prices.length < 26) {
      return { line: 0, signal: 0, histogram: 0 };
    }
    
    // Calculate 12-period EMA
    const ema12 = this.calculateEMA(prices, 12);
    
    // Calculate 26-period EMA
    const ema26 = this.calculateEMA(prices, 26);
    
    // MACD line is the difference
    const macdLine = ema12 - ema26;
    
    // Calculate 9-period EMA of MACD line (signal line)
    const signalLine = this.calculateEMA([macdLine].concat(prices.slice(-9)), 9);
    
    return {
      line: isNaN(macdLine) ? 0 : macdLine,
      signal: isNaN(signalLine) ? 0 : signalLine,
      histogram: isNaN(macdLine - signalLine) ? 0 : macdLine - signalLine
    };
  }

  calculateEMA(prices, period) {
    if (!prices || prices.length === 0) return 0;
    
    // Proper EMA calculation
    const k = 2 / (period + 1);
    let ema = prices[0];
    
    for (let i = 1; i < prices.length; i++) {
      const value = prices[i];
      if (!isNaN(value)) {
        ema = value * k + ema * (1 - k);
      }
    }
    
    return ema;
  }

  calculateMomentum(prices, period) {
    if (prices.length < period + 1 || period <= 0) return 0;
    
    const current = prices[prices.length - 1];
    const past = prices[prices.length - 1 - period];
    
    if (isNaN(current) || isNaN(past) || past === 0) return 0;
    
    return ((current - past) / past) * 100;
  }

  detectDivergence(data) {
    if (!data || data.length < 5) return { type: 'none', strength: 0 };
    
    const prices = data.map(day => day.close);
    
    // Calculate RSI for each point
    const rsiValues = [];
    for (let i = 14; i < prices.length; i++) {
      const rsi = this.calculateRSI(prices.slice(0, i + 1), 14);
      if (!isNaN(rsi)) {
        rsiValues.push(rsi);
      }
    }
    
    // Look for bullish divergence (price makes lower low, RSI makes higher low)
    let bullishStrength = 0;
    if (prices.length >= 3 && rsiValues.length >= 3) {
      const priceLL = prices[prices.length - 1] < prices[prices.length - 3];
      const rsiHL = rsiValues[rsiValues.length - 1] > rsiValues[rsiValues.length - 3];
      
      if (priceLL && rsiHL) {
        bullishStrength = 0.7;
      }
    }
    
    // Look for bearish divergence (price makes higher high, RSI makes lower high)
    let bearishStrength = 0;
    if (prices.length >= 3 && rsiValues.length >= 3) {
      const priceHH = prices[prices.length - 1] > prices[prices.length - 3];
      const rsiLH = rsiValues[rsiValues.length - 1] < rsiValues[rsiValues.length - 3];
      
      if (priceHH && rsiLH) {
        bearishStrength = 0.7;
      }
    }
    
    if (bullishStrength > bearishStrength) {
      return { type: 'bullish', strength: bullishStrength };
    } else if (bearishStrength > bullishStrength) {
      return { type: 'bearish', strength: bearishStrength };
    } else {
      return { type: 'none', strength: 0 };
    }
  }
}

module.exports = { MomentumDivergenceAgent };