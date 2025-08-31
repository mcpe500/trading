const { Agent } = require('./agent');

class VolatilityForecastingAgent extends Agent {
  constructor(id) {
    super(id, 'Volatility Forecasting Agent', 'Volatility Prediction');
    this.shortTermPeriod = 5; // 5-day volatility
    this.longTermPeriod = 20; // 20-day volatility
    this.volatilityThreshold = 0.02; // 2% daily volatility threshold
  }

  makeDecision(symbol, historicalData, currentQuote) {
    try {
      if (!historicalData || historicalData.length < this.longTermPeriod + 1) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.4, 
          reason: 'Insufficient data for volatility forecasting'
        };
      }

      // Validate that we have valid close prices
      const validData = historicalData.filter(day => 
        day && day.close !== undefined && day.close !== null
      );
      
      if (validData.length < this.longTermPeriod + 1) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.4, 
          reason: 'Insufficient valid data for volatility forecasting'
        };
      }

      // Extract prices
      const prices = validData.map(day => day.close);
      
      // Calculate current volatility
      const currentVolatility = this.calculateVolatility(prices, this.shortTermPeriod);
      
      // Calculate historical volatility
      const historicalVolatility = this.calculateVolatility(prices, this.longTermPeriod);
      
      // Forecast future volatility using GARCH(1,1) model approximation
      const forecastedVolatility = this.forecastVolatility(prices, this.shortTermPeriod);
      
      // Determine action based on volatility analysis
      let action = 'HOLD';
      let confidence = 0.5;
      let reason = 'Neutral volatility outlook';
      
      // High current volatility
      if (currentVolatility > this.volatilityThreshold * 2) {
        action = 'SELL';
        confidence = Math.min(0.85, currentVolatility * 10);
        reason = 'Extremely high current volatility - increased risk';
      }
      // Increasing volatility trend
      else if (currentVolatility > historicalVolatility * 1.5) {
        action = 'SELL';
        confidence = Math.min(0.8, (currentVolatility / historicalVolatility - 1) * 2);
        reason = 'Increasing volatility trend - market uncertainty';
      }
      // Decreasing volatility trend (consolidation)
      else if (currentVolatility < historicalVolatility * 0.7) {
        action = 'BUY';
        confidence = Math.min(0.75, (1 - currentVolatility / historicalVolatility) * 2);
        reason = 'Decreasing volatility - potential breakout opportunity';
      }
      // Forecasted volatility changes
      else if (forecastedVolatility > currentVolatility * 1.3) {
        action = 'SELL';
        confidence = Math.min(0.8, (forecastedVolatility / currentVolatility - 1) * 1.5);
        reason = 'Forecasted increase in volatility - potential market turbulence';
      }
      else if (forecastedVolatility < currentVolatility * 0.8) {
        action = 'BUY';
        confidence = Math.min(0.7, (1 - forecastedVolatility / currentVolatility) * 1.5);
        reason = 'Forecasted decrease in volatility - potential consolidation';
      }
      
      return {
        agent: this.name,
        action,
        confidence: isNaN(confidence) ? 0.5 : confidence,
        reason,
        volatility: {
          current: isNaN(currentVolatility) ? 0 : currentVolatility,
          historical: isNaN(historicalVolatility) ? 0 : historicalVolatility,
          forecasted: isNaN(forecastedVolatility) ? 0 : forecastedVolatility
        }
      };
    } catch (error) {
      console.error('Error in VolatilityForecastingAgent:', error);
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.1, 
        reason: 'Error in volatility forecasting',
        error: error.message
      };
    }
  }

  calculateVolatility(prices, period) {
    if (prices.length < period + 1 || period <= 0) return 0;
    
    // Calculate returns for the specified period
    const returns = [];
    for (let i = prices.length - period; i < prices.length; i++) {
      if (i > 0 && prices[i-1] !== 0) {
        const returnVal = (prices[i] - prices[i-1]) / prices[i-1];
        if (!isNaN(returnVal)) {
          returns.push(returnVal);
        }
      }
    }
    
    if (returns.length < 2) return 0;
    
    // Calculate standard deviation of returns (volatility)
    const mean = returns.reduce((sum, ret) => sum + ret, 0) / returns.length;
    const squaredDiffs = returns.map(ret => {
      const diff = ret - mean;
      return diff * diff;
    });
    const variance = squaredDiffs.reduce((sum, sq) => sum + sq, 0) / (returns.length - 1);
    
    return Math.sqrt(variance);
  }

  forecastVolatility(prices, period) {
    if (prices.length < period * 2 + 1) return this.calculateVolatility(prices, period);
    
    // Simplified GARCH(1,1) model approximation for volatility forecasting
    // In a real implementation, this would be more complex
    
    // Get recent volatility
    const recentVolatility = this.calculateVolatility(prices, period);
    const longTermVolatility = this.calculateVolatility(prices, period * 4);
    
    // GARCH parameters (simplified)
    const omega = 0.000001; // Long-term variance
    const alpha = 0.1; // Weight for recent shocks
    const beta = 0.85; // Weight for past variance
    
    // Forecast next period variance
    const recentReturn = (prices[prices.length - 1] - prices[prices.length - 2]) / prices[prices.length - 2];
    const recentShock = isNaN(recentReturn) ? 0 : recentReturn * recentReturn;
    const forecastedVariance = omega + alpha * recentShock + beta * recentVolatility * recentVolatility;
    
    // Add mean reversion component
    const meanReversion = 0.1 * (longTermVolatility * longTermVolatility - recentVolatility * recentVolatility);
    const adjustedForecast = forecastedVariance + meanReversion;
    
    return Math.sqrt(Math.max(0, adjustedForecast));
  }
}

module.exports = { VolatilityForecastingAgent };