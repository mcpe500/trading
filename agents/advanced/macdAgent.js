const { Agent } = require('../agent');

class MACDAgent extends Agent {
  constructor(id) {
    super(id, 'MACD Agent', 'MACD Analysis');
  }

  makeDecision(symbol, historicalData, currentQuote) {
    try {
      if (!historicalData || historicalData.length < 26) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.5, 
          reason: 'Insufficient data for MACD analysis (need at least 26 periods)'
        };
      }

      // Validate that we have valid close prices
      const validData = historicalData.filter(day => 
        day && day.close !== undefined && day.close !== null
      );
      
      if (validData.length < 26) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.5, 
          reason: 'Insufficient valid price data for MACD'
        };
      }

      // Calculate MACD indicators
      const prices = validData.map(day => day.close);
      
      // Calculate MACD line (12 EMA - 26 EMA)
      const ema12 = this.calculateEMA(prices, 12);
      const ema26 = this.calculateEMA(prices, 26);
      const macdLine = ema12 - ema26;
      
      // Calculate signal line (9-period EMA of MACD line)
      // For simplicity, we'll use a portion of the MACD line history
      const macdHistory = [];
      for (let i = Math.max(0, prices.length - 26); i < prices.length; i++) {
        const shortEMA = this.calculateEMA(prices.slice(0, i + 1), 12);
        const longEMA = this.calculateEMA(prices.slice(0, i + 1), 26);
        macdHistory.push(shortEMA - longEMA);
      }
      
      const signalLine = this.calculateEMA(macdHistory, 9);
      
      // Calculate histogram
      const histogram = macdLine - signalLine;
      
      // Calculate current price
      const currentPrice = currentQuote && currentQuote.price !== undefined ? 
        currentQuote.price : prices[prices.length - 1];
      
      // Decision logic based on MACD signals
      let action = 'HOLD';
      let confidence = 0.5;
      let reason = '';
      
      // Bullish crossover
      if (macdLine > signalLine && this.isBullishCrossover(macdHistory, signalLine)) {
        action = 'BUY';
        confidence = Math.min(0.9, 0.6 + Math.abs(histogram) * 10);
        reason = 'Bullish MACD crossover detected';
      } 
      // Bearish crossover
      else if (macdLine < signalLine && this.isBearishCrossover(macdHistory, signalLine)) {
        action = 'SELL';
        confidence = Math.min(0.9, 0.6 + Math.abs(histogram) * 10);
        reason = 'Bearish MACD crossover detected';
      }
      // Positive histogram divergence
      else if (histogram > 0 && this.isHistogramExpanding(histogram, macdHistory)) {
        action = 'BUY';
        confidence = Math.min(0.8, 0.5 + histogram * 5);
        reason = 'MACD histogram expanding positively';
      }
      // Negative histogram divergence
      else if (histogram < 0 && this.isHistogramContracting(histogram, macdHistory)) {
        action = 'SELL';
        confidence = Math.min(0.8, 0.5 + Math.abs(histogram) * 5);
        reason = 'MACD histogram contracting negatively';
      }
      // Zero line cross
      else if (macdLine > 0 && this.isCrossingZero(macdHistory, 'positive')) {
        action = 'BUY';
        confidence = 0.75;
        reason = 'MACD line crossing above zero';
      } else if (macdLine < 0 && this.isCrossingZero(macdHistory, 'negative')) {
        action = 'SELL';
        confidence = 0.75;
        reason = 'MACD line crossing below zero';
      } else {
        reason = 'No significant MACD signals detected';
      }
      
      return {
        agent: this.name,
        action,
        confidence: isNaN(confidence) ? 0.5 : confidence,
        reason,
        indicators: {
          macdLine: isNaN(macdLine) ? 0 : macdLine,
          signalLine: isNaN(signalLine) ? 0 : signalLine,
          histogram: isNaN(histogram) ? 0 : histogram,
          ema12: isNaN(ema12) ? currentPrice : ema12,
          ema26: isNaN(ema26) ? currentPrice : ema26
        }
      };
    } catch (error) {
      console.error('Error in MACDAgent:', error);
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.1, 
        reason: 'Error in MACD analysis',
        error: error.message
      };
    }
  }

  calculateEMA(prices, period) {
    if (!prices || prices.length === 0) return 0;
    
    // Calculate the smoothing factor
    const k = 2 / (period + 1);
    
    // Initialize EMA with the first price
    let ema = prices[0];
    
    // Calculate EMA for each subsequent price
    for (let i = 1; i < prices.length; i++) {
      ema = prices[i] * k + ema * (1 - k);
    }
    
    return ema;
  }

  isBullishCrossover(macdHistory, signalLine) {
    if (macdHistory.length < 3) return false;
    
    // Check if MACD crossed above signal line recently
    const prevDiff = macdHistory[macdHistory.length - 2] - signalLine;
    const currentDiff = macdHistory[macdHistory.length - 1] - signalLine;
    
    return prevDiff <= 0 && currentDiff > 0;
  }

  isBearishCrossover(macdHistory, signalLine) {
    if (macdHistory.length < 3) return false;
    
    // Check if MACD crossed below signal line recently
    const prevDiff = macdHistory[macdHistory.length - 2] - signalLine;
    const currentDiff = macdHistory[macdHistory.length - 1] - signalLine;
    
    return prevDiff >= 0 && currentDiff < 0;
  }

  isHistogramExpanding(histogram, macdHistory) {
    if (macdHistory.length < 3) return false;
    
    // Check if histogram is expanding in the positive direction
    const prevHistogram = macdHistory[macdHistory.length - 2] - 
                         this.calculateEMA(macdHistory.slice(0, macdHistory.length - 1), 9);
    
    return histogram > 0 && histogram > prevHistogram;
  }

  isHistogramContracting(histogram, macdHistory) {
    if (macdHistory.length < 3) return false;
    
    // Check if histogram is contracting in the negative direction
    const prevHistogram = macdHistory[macdHistory.length - 2] - 
                         this.calculateEMA(macdHistory.slice(0, macdHistory.length - 1), 9);
    
    return histogram < 0 && histogram < prevHistogram;
  }

  isCrossingZero(macdHistory, direction) {
    if (macdHistory.length < 3) return false;
    
    const prevValue = macdHistory[macdHistory.length - 2];
    const currentValue = macdHistory[macdHistory.length - 1];
    
    if (direction === 'positive') {
      return prevValue <= 0 && currentValue > 0;
    } else {
      return prevValue >= 0 && currentValue < 0;
    }
  }
}

module.exports = { MACDAgent };