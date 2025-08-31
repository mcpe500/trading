const { Agent } = require('./agent');

class FundamentalAnalysisAgent extends Agent {
  constructor(id) {
    super(id, 'Fundamental Analysis Agent', 'Financial Metrics');
    // Define thresholds for fundamental indicators
    this.peRatioThreshold = 25; // P/E ratio threshold for overvaluation
    this.pbRatioThreshold = 3;  // P/B ratio threshold
    this.debtToEquityThreshold = 0.5; // Debt to equity ratio threshold
    this.roeThreshold = 0.15; // Return on equity threshold (15%)
    this.dividendYieldThreshold = 0.02; // Minimum dividend yield (2%)
  }

  makeDecision(symbol, historicalData, currentQuote) {
    try {
      // Validate inputs
      if (!currentQuote || !historicalData || historicalData.length < 2) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.3, 
          reason: 'Insufficient data for fundamental analysis'
        };
      }

      // Extract fundamental data from quote (simplified for this example)
      // In a real implementation, we would fetch additional fundamental data
      const marketCap = currentQuote.marketCap;
      const price = currentQuote.price;
      const previousClose = currentQuote.previousClose;
      
      // Calculate some basic metrics
      const priceChange = previousClose ? (price - previousClose) / previousClose : 0;
      
      // Simplified fundamental scoring (in a real system, we would fetch actual fundamentals)
      let score = 0;
      let factors = [];
      
      // Price momentum factor
      if (priceChange > 0.05) { // 5% positive momentum
        score += 0.3;
        factors.push('Strong price momentum');
      } else if (priceChange < -0.05) { // 5% negative momentum
        score -= 0.3;
        factors.push('Negative price momentum');
      }
      
      // Market cap factor (large caps are generally more stable)
      if (marketCap && marketCap > 10000000000) { // $10 billion
        score += 0.2;
        factors.push('Large market capitalization');
      } else if (marketCap && marketCap < 2000000000) { // $2 billion
        score -= 0.1;
        factors.push('Small market capitalization');
      }
      
      // Determine action based on score
      let action = 'HOLD';
      let confidence = 0.5;
      let reason = 'Neutral fundamental outlook';
      
      if (score > 0.3) {
        action = 'BUY';
        confidence = Math.min(0.9, 0.5 + score);
        reason = `Positive fundamental factors: ${factors.join(', ')}`;
      } else if (score < -0.1) {
        action = 'SELL';
        confidence = Math.min(0.9, 0.5 - score);
        reason = `Negative fundamental factors: ${factors.join(', ')}`;
      }
      
      return {
        agent: this.name,
        action,
        confidence: isNaN(confidence) ? 0.5 : confidence,
        reason,
        fundamentals: {
          marketCap: marketCap || 'N/A',
          priceChange: priceChange * 100, // percentage
          score: isNaN(score) ? 0 : score
        }
      };
    } catch (error) {
      console.error('Error in FundamentalAnalysisAgent:', error);
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.1, 
        reason: 'Error in fundamental analysis',
        error: error.message
      };
    }
  }
}

module.exports = { FundamentalAnalysisAgent };