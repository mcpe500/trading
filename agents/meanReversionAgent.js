const { Agent } = require('./agent');

class MeanReversionAgent extends Agent {
  constructor(id) {
    super(id, 'Mean Reversion Agent', 'Statistical Mean Reversion');
    this.lookbackPeriod = 20; // 20-day lookback for mean calculation
    this.stdDevPeriod = 20; // 20-day lookback for standard deviation
    this.zScoreThreshold = 2; // Z-score threshold for mean reversion signal
  }

  makeDecision(symbol, historicalData, currentQuote) {
    try {
      if (!historicalData || historicalData.length < 25) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.3, 
          reason: 'Insufficient data for mean reversion analysis'
        };
      }

      // Validate that we have valid close prices
      const validData = historicalData.filter(day => 
        day && day.close !== undefined && day.close !== null
      );
      
      if (validData.length < 25) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.3, 
          reason: 'Insufficient valid data for mean reversion analysis'
        };
      }

      // Extract prices
      const prices = validData.map(day => day.close);
      
      // Calculate moving average and standard deviation
      const movingAvg = this.calculateSMA(prices, this.lookbackPeriod);
      const stdDev = this.calculateStandardDeviation(prices, this.stdDevPeriod);
      
      // Current price
      const currentPrice = currentQuote && currentQuote.price !== undefined ? 
        currentQuote.price : prices[prices.length - 1];
      
      // Calculate Z-score
      const zScore = stdDev !== 0 ? (currentPrice - movingAvg) / stdDev : 0;
      
      // Determine action based on Z-score
      let action = 'HOLD';
      let confidence = 0.5;
      let reason = 'Price near historical average';
      
      // If Z-score is above threshold, price is significantly above average (overbought)
      if (zScore > this.zScoreThreshold) {
        action = 'SELL';
        confidence = Math.min(0.9, 0.7 + (zScore - this.zScoreThreshold) * 0.1);
        reason = `Price significantly above average (Z-score: ${zScore.toFixed(2)}) - overbought condition`;
      }
      // If Z-score is below negative threshold, price is significantly below average (oversold)
      else if (zScore < -this.zScoreThreshold) {
        action = 'BUY';
        confidence = Math.min(0.9, 0.7 + (Math.abs(zScore) - this.zScoreThreshold) * 0.1);
        reason = `Price significantly below average (Z-score: ${zScore.toFixed(2)}) - oversold condition`;
      }
      // If Z-score is approaching thresholds, moderate signal
      else if (zScore > this.zScoreThreshold * 0.7) {
        action = 'SELL';
        confidence = 0.6;
        reason = `Price approaching overbought territory (Z-score: ${zScore.toFixed(2)})`;
      }
      else if (zScore < -this.zScoreThreshold * 0.7) {
        action = 'BUY';
        confidence = 0.6;
        reason = `Price approaching oversold territory (Z-score: ${zScore.toFixed(2)})`;
      }
      
      // Check for mean reversion momentum
      const momentum = this.checkMeanReversionMomentum(prices, movingAvg);
      if (momentum.signal !== 'HOLD') {
        action = momentum.signal;
        confidence = Math.min(0.95, confidence + 0.1);
        reason += `. ${momentum.reason}`;
      }
      
      return {
        agent: this.name,
        action,
        confidence: isNaN(confidence) ? 0.5 : confidence,
        reason,
        meanReversion: {
          currentPrice: isNaN(currentPrice) ? 0 : currentPrice,
          movingAverage: isNaN(movingAvg) ? 0 : movingAvg,
          standardDeviation: isNaN(stdDev) ? 0 : stdDev,
          zScore: isNaN(zScore) ? 0 : zScore,
          upperBand: isNaN(movingAvg + (stdDev * this.zScoreThreshold)) ? 0 : movingAvg + (stdDev * this.zScoreThreshold),
          lowerBand: isNaN(movingAvg - (stdDev * this.zScoreThreshold)) ? 0 : movingAvg - (stdDev * this.zScoreThreshold)
        }
      };
    } catch (error) {
      console.error('Error in MeanReversionAgent:', error);
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.1, 
        reason: 'Error in mean reversion analysis',
        error: error.message
      };
    }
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

  calculateStandardDeviation(prices, period) {
    if (prices.length < period || period <= 0) return 0;
    
    // Calculate mean
    const mean = this.calculateSMA(prices, period);
    
    // Calculate sum of squared differences
    const slice = prices.slice(-period);
    const squaredDiffs = slice.map(price => {
      const diff = price - mean;
      return diff * diff;
    });
    
    const sumSquaredDiffs = squaredDiffs.reduce((acc, val) => acc + val, 0);
    const variance = sumSquaredDiffs / period;
    
    return Math.sqrt(variance);
  }

  checkMeanReversionMomentum(prices, movingAvg) {
    if (prices.length < 5) return { signal: 'HOLD', reason: '' };
    
    // Check recent price action relative to moving average
    const recentPrices = prices.slice(-5);
    const aboveMA = recentPrices.filter(price => price > movingAvg).length;
    const belowMA = recentPrices.filter(price => price < movingAvg).length;
    
    // If price has been above MA for several periods and is now reverting
    if (aboveMA >= 4 && prices[prices.length - 1] < prices[prices.length - 2]) {
      return {
        signal: 'SELL',
        reason: 'Price reverting from above average after extended period'
      };
    }
    
    // If price has been below MA for several periods and is now reverting
    if (belowMA >= 4 && prices[prices.length - 1] > prices[prices.length - 2]) {
      return {
        signal: 'BUY',
        reason: 'Price reverting from below average after extended period'
      };
    }
    
    return { signal: 'HOLD', reason: '' };
  }
}

module.exports = { MeanReversionAgent };