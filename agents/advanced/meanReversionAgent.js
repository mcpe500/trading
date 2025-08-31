const { Agent } = require('../agent');

class MeanReversionAgent extends Agent {
  constructor(id) {
    super(id, 'Mean Reversion Agent', 'Mean Reversion Analysis');
  }

  makeDecision(symbol, historicalData, currentQuote) {
    try {
      if (!historicalData || historicalData.length < 10) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.5, 
          reason: 'Insufficient data for mean reversion analysis'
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
          confidence: 0.5, 
          reason: 'Insufficient valid price data'
        };
      }

      // Calculate statistical measures
      const prices = validData.map(day => day.close);
      const mean = this.calculateMean(prices);
      const stdDev = this.calculateStdDev(prices, mean);
      
      // Calculate current price and z-score
      const currentPrice = currentQuote && currentQuote.price !== undefined ? 
        currentQuote.price : prices[prices.length - 1];
      
      const zScore = stdDev > 0 ? (currentPrice - mean) / stdDev : 0;
      
      // Calculate Bollinger Bands
      const bbPeriod = Math.min(20, prices.length);
      const bb = this.calculateBollingerBands(prices, bbPeriod, 2);
      
      // Calculate distance from mean
      const distanceFromMean = mean > 0 ? (currentPrice - mean) / mean : 0;
      
      // Calculate recent momentum (last 5 days)
      const recentPrices = prices.slice(-5);
      const recentMomentum = recentPrices.length >= 2 ? 
        (recentPrices[recentPrices.length - 1] - recentPrices[0]) / recentPrices[0] : 0;
      
      // Decision logic based on mean reversion principles
      let action = 'HOLD';
      let confidence = 0.5;
      let reason = '';
      
      // Oversold conditions (buy signal)
      if (zScore < -2.0) {
        action = 'BUY';
        confidence = Math.min(0.9, Math.abs(zScore) / 3);
        reason = 'Price significantly below mean (oversold)';
      } else if (currentPrice < bb.lower && zScore < -1.5) {
        action = 'BUY';
        confidence = Math.min(0.85, (bb.lower - currentPrice) / currentPrice * 10);
        reason = 'Price below lower Bollinger Band';
      } else if (zScore < -1.0 && recentMomentum > 0.01) {
        // Price is below mean but showing positive momentum
        action = 'BUY';
        confidence = 0.7;
        reason = 'Price below mean with positive reversal momentum';
      }
      // Overbought conditions (sell signal)
      else if (zScore > 2.0) {
        action = 'SELL';
        confidence = Math.min(0.9, Math.abs(zScore) / 3);
        reason = 'Price significantly above mean (overbought)';
      } else if (currentPrice > bb.upper && zScore > 1.5) {
        action = 'SELL';
        confidence = Math.min(0.85, (currentPrice - bb.upper) / currentPrice * 10);
        reason = 'Price above upper Bollinger Band';
      } else if (zScore > 1.0 && recentMomentum < -0.01) {
        // Price is above mean but showing negative momentum
        action = 'SELL';
        confidence = 0.7;
        reason = 'Price above mean with negative reversal momentum';
      }
      // Neutral mean reversion
      else if (Math.abs(zScore) < 0.5 && Math.abs(distanceFromMean) < 0.01) {
        // If we're very close to the mean, look for reversal patterns
        if (recentMomentum > 0.02) {
          action = 'BUY';
          confidence = 0.6;
          reason = 'Price near mean with positive momentum';
        } else if (recentMomentum < -0.02) {
          action = 'SELL';
          confidence = 0.6;
          reason = 'Price near mean with negative momentum';
        } else {
          reason = 'Price at mean with no clear momentum';
        }
      } else {
        reason = 'No significant mean reversion signals detected';
      }
      
      return {
        agent: this.name,
        action,
        confidence: isNaN(confidence) ? 0.5 : confidence,
        reason,
        indicators: {
          mean: isNaN(mean) ? currentPrice : mean,
          stdDev: isNaN(stdDev) ? 0 : stdDev,
          zScore: isNaN(zScore) ? 0 : zScore,
          currentPrice: isNaN(currentPrice) ? 0 : currentPrice,
          distanceFromMean: isNaN(distanceFromMean) ? 0 : distanceFromMean,
          recentMomentum: isNaN(recentMomentum) ? 0 : recentMomentum,
          bollingerBands: {
            upper: isNaN(bb.upper) ? currentPrice : bb.upper,
            middle: isNaN(bb.middle) ? mean : bb.middle,
            lower: isNaN(bb.lower) ? currentPrice : bb.lower
          }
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

  calculateMean(prices) {
    if (!prices || prices.length === 0) return 0;
    const validPrices = prices.filter(price => !isNaN(price));
    if (validPrices.length === 0) return 0;
    
    const sum = validPrices.reduce((acc, price) => acc + price, 0);
    return sum / validPrices.length;
  }

  calculateStdDev(prices, mean) {
    if (!prices || prices.length === 0 || mean === undefined) return 0;
    const validPrices = prices.filter(price => !isNaN(price));
    if (validPrices.length === 0) return 0;
    
    const squaredDiffs = validPrices.map(price => {
      const diff = price - mean;
      return diff * diff;
    });
    
    const variance = squaredDiffs.reduce((sum, sq) => sum + sq, 0) / validPrices.length;
    return Math.sqrt(variance);
  }

  calculateBollingerBands(prices, period, multiplier) {
    if (!prices || prices.length < period || period <= 0) {
      const lastPrice = prices.length > 0 ? prices[prices.length - 1] : 0;
      return { upper: lastPrice, middle: lastPrice, lower: lastPrice };
    }
    
    // Get recent prices for the period
    const recentPrices = prices.slice(-period);
    const mean = this.calculateMean(recentPrices);
    const stdDev = this.calculateStdDev(recentPrices, mean);
    
    return {
      upper: mean + (stdDev * multiplier),
      middle: mean,
      lower: mean - (stdDev * multiplier)
    };
  }
}

module.exports = { MeanReversionAgent };