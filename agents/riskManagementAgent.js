const { Agent } = require('./agent');

class RiskManagementAgent extends Agent {
  constructor(id) {
    super(id, 'Risk Management Agent', 'Risk Assessment');
    this.maxDrawdown = 0.05; // 5% maximum drawdown
    this.positionSizeLimit = 0.1; // 10% position size limit
    this.volatilityThreshold = 0.02; // 2% daily volatility threshold
  }

  makeDecision(symbol, historicalData, currentQuote, proposedAction, proposedConfidence) {
    try {
      // Validate inputs
      if (!proposedAction || proposedConfidence === undefined) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.8, 
          reason: 'Invalid proposed action or confidence',
          riskAdjusted: true
        };
      }
      
      if (!historicalData || historicalData.length < 2) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.8, 
          reason: 'Insufficient data for risk assessment',
          riskAdjusted: true
        };
      }

      // Calculate volatility
      const volatility = this.calculateVolatility(historicalData);
      
      // Check if volatility is too high
      if (volatility > this.volatilityThreshold && proposedAction !== 'HOLD') {
        return {
          agent: this.name,
          action: 'HOLD',
          confidence: 0.9,
          reason: `High volatility (${(volatility * 100).toFixed(2)}%) exceeds threshold`,
          riskAdjusted: true,
          originalAction: proposedAction,
          originalConfidence: proposedConfidence
        };
      }
      
      // Adjust confidence based on volatility
      const volatilityAdjustment = Math.max(0, 1 - (volatility / this.volatilityThreshold));
      const adjustedConfidence = proposedConfidence * volatilityAdjustment;
      
      return {
        agent: this.name,
        action: proposedAction,
        confidence: isNaN(adjustedConfidence) ? proposedConfidence : adjustedConfidence,
        reason: `Risk assessment complete. Volatility: ${(volatility * 100).toFixed(2)}%`,
        riskAdjusted: true,
        volatility: isNaN(volatility) ? 0 : volatility
      };
    } catch (error) {
      console.error('Error in RiskManagementAgent:', error);
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.9, 
        reason: 'Error in risk assessment',
        riskAdjusted: true,
        error: error.message
      };
    }
  }

  calculateVolatility(historicalData) {
    if (historicalData.length < 2) return 0;
    
    // Calculate daily returns
    const returns = [];
    for (let i = 1; i < historicalData.length; i++) {
      const currentDay = historicalData[i];
      const previousDay = historicalData[i-1];
      
      // Validate data
      if (!currentDay || !previousDay || 
          currentDay.close === undefined || previousDay.close === undefined ||
          previousDay.close === 0 || currentDay.close === null || previousDay.close === null) {
        continue;
      }
      
      const returnPct = (currentDay.close - previousDay.close) / previousDay.close;
      if (!isNaN(returnPct)) {
        returns.push(returnPct);
      }
    }
    
    if (returns.length < 2) return 0;
    
    // Calculate standard deviation of returns
    const mean = returns.reduce((sum, ret) => sum + ret, 0) / returns.length;
    const squaredDiffs = returns.map(ret => {
      const diff = ret - mean;
      return diff * diff;
    });
    const variance = squaredDiffs.reduce((sum, sq) => sum + sq, 0) / returns.length;
    
    return Math.sqrt(variance);
  }
}

module.exports = { RiskManagementAgent };