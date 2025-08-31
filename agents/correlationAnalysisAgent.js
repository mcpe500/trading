const { Agent } = require('./agent');

class CorrelationAnalysisAgent extends Agent {
  constructor(id) {
    super(id, 'Correlation Analysis Agent', 'Market Correlation');
    // Define market indices for correlation analysis
    this.marketIndices = ['^GSPC', '^DJI', '^IXIC']; // S&P 500, Dow Jones, Nasdaq
    this.sectors = ['XLK', 'XLF', 'XLE', 'XLB', 'XLV', 'XLY', 'XLI', 'XLP', 'XLU', 'XLRE'];
  }

  makeDecision(symbol, historicalData, currentQuote) {
    try {
      if (!historicalData || historicalData.length < 10) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.3, 
          reason: 'Insufficient data for correlation analysis'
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
          confidence: 0.3, 
          reason: 'Insufficient valid data for correlation analysis'
        };
      }

      // Extract stock prices
      const stockPrices = validData.map(day => day.close);
      
      // Calculate correlations (simplified for this example)
      // In a real implementation, we would fetch actual index data
      const correlations = this.calculateSimplifiedCorrelations(stockPrices);
      
      // Analyze correlations
      const marketCorrelation = correlations.market || 0;
      const sectorCorrelation = correlations.sector || 0;
      
      // Determine action based on correlations
      let action = 'HOLD';
      let confidence = 0.5;
      let reason = 'Neutral correlation outlook';
      
      // If stock is moving opposite to market (negative correlation), it might be a hedge
      if (marketCorrelation < -0.3) {
        action = 'BUY';
        confidence = Math.min(0.8, 0.5 + Math.abs(marketCorrelation) * 0.5);
        reason = 'Negative market correlation - potential hedge opportunity';
      }
      // If stock is highly correlated with market, consider market direction
      else if (marketCorrelation > 0.7) {
        // In a simplified approach, we'll use price momentum as market direction indicator
        const momentum = this.calculateMomentum(stockPrices, 5);
        if (momentum > 2) { // 2% positive momentum
          action = 'BUY';
          confidence = Math.min(0.8, 0.5 + momentum / 10);
          reason = 'High market correlation with positive market momentum';
        } else if (momentum < -2) { // 2% negative momentum
          action = 'SELL';
          confidence = Math.min(0.8, 0.5 + Math.abs(momentum) / 10);
          reason = 'High market correlation with negative market momentum';
        }
      }
      // Moderate correlation with sector
      else if (sectorCorrelation > 0.5) {
        const sectorMomentum = this.calculateMomentum(stockPrices, 5);
        if (sectorMomentum > 1) {
          action = 'BUY';
          confidence = Math.min(0.7, 0.4 + sectorMomentum / 5);
          reason = 'Positive sector correlation with positive sector momentum';
        } else if (sectorMomentum < -1) {
          action = 'SELL';
          confidence = Math.min(0.7, 0.4 + Math.abs(sectorMomentum) / 5);
          reason = 'Positive sector correlation with negative sector momentum';
        }
      }
      
      return {
        agent: this.name,
        action,
        confidence: isNaN(confidence) ? 0.5 : confidence,
        reason,
        correlations: {
          market: isNaN(marketCorrelation) ? 0 : marketCorrelation,
          sector: isNaN(sectorCorrelation) ? 0 : sectorCorrelation
        }
      };
    } catch (error) {
      console.error('Error in CorrelationAnalysisAgent:', error);
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.1, 
        reason: 'Error in correlation analysis',
        error: error.message
      };
    }
  }

  calculateSimplifiedCorrelations(stockPrices) {
    // Simplified correlation calculation for demonstration
    // In a real implementation, we would fetch actual index data
    
    if (stockPrices.length < 10) return { market: 0, sector: 0 };
    
    // Calculate price changes
    const stockReturns = [];
    for (let i = 1; i < stockPrices.length; i++) {
      if (stockPrices[i-1] !== 0) {
        const returnVal = (stockPrices[i] - stockPrices[i-1]) / stockPrices[i-1];
        stockReturns.push(isNaN(returnVal) ? 0 : returnVal);
      }
    }
    
    // Generate synthetic market returns (for demonstration)
    // In a real implementation, we would fetch actual market data
    const marketReturns = stockReturns.map(ret => ret + (Math.random() - 0.5) * 0.02);
    const sectorReturns = stockReturns.map(ret => ret + (Math.random() - 0.5) * 0.03);
    
    // Calculate correlations
    const marketCorrelation = this.calculateCorrelation(stockReturns, marketReturns);
    const sectorCorrelation = this.calculateCorrelation(stockReturns, sectorReturns);
    
    return {
      market: isNaN(marketCorrelation) ? 0 : marketCorrelation,
      sector: isNaN(sectorCorrelation) ? 0 : sectorCorrelation
    };
  }

  calculateCorrelation(returns1, returns2) {
    if (returns1.length !== returns2.length || returns1.length < 2) return 0;
    
    // Calculate means
    const mean1 = returns1.reduce((sum, val) => sum + val, 0) / returns1.length;
    const mean2 = returns2.reduce((sum, val) => sum + val, 0) / returns2.length;
    
    // Calculate covariance and standard deviations
    let covariance = 0;
    let variance1 = 0;
    let variance2 = 0;
    
    for (let i = 0; i < returns1.length; i++) {
      const diff1 = returns1[i] - mean1;
      const diff2 = returns2[i] - mean2;
      
      covariance += diff1 * diff2;
      variance1 += diff1 * diff1;
      variance2 += diff2 * diff2;
    }
    
    covariance /= returns1.length - 1;
    variance1 /= returns1.length - 1;
    variance2 /= returns2.length - 1;
    
    const stdDev1 = Math.sqrt(variance1);
    const stdDev2 = Math.sqrt(variance2);
    
    // Calculate correlation coefficient
    if (stdDev1 === 0 || stdDev2 === 0) return 0;
    
    return covariance / (stdDev1 * stdDev2);
  }

  calculateMomentum(prices, period) {
    if (prices.length < period + 1 || period <= 0) return 0;
    
    const current = prices[prices.length - 1];
    const past = prices[prices.length - 1 - period];
    
    if (isNaN(current) || isNaN(past) || past === 0) return 0;
    
    return ((current - past) / past) * 100;
  }
}

module.exports = { CorrelationAnalysisAgent };