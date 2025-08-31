const { Agent } = require('../agent');

class MarketCycleAgent extends Agent {
  constructor(id) {
    super(id, 'Market Cycle Agent', 'Market Cycle Analysis');
  }

  makeDecision(symbol, historicalData, currentQuote) {
    try {
      if (!historicalData || historicalData.length < 30) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.5, 
          reason: 'Insufficient data for market cycle analysis'
        };
      }

      // Validate that we have valid data
      const validData = historicalData.filter(day => 
        day && day.close !== undefined && day.close !== null
      );
      
      if (validData.length < 30) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.5, 
          reason: 'Insufficient valid price data'
        };
      }

      // Calculate cycle indicators
      const prices = validData.map(day => day.close);
      
      // Calculate current price
      const currentPrice = currentQuote && currentQuote.price !== undefined ? 
        currentQuote.price : prices[prices.length - 1];
      
      // Calculate various cycle measures
      const cycles = this.analyzeCycles(prices);
      
      // Determine market phase
      const marketPhase = this.determineMarketPhase(cycles, currentPrice, prices);
      
      // Decision logic based on market cycle analysis
      let action = 'HOLD';
      let confidence = 0.5;
      let reason = '';
      
      // Early cycle buying opportunities
      if (marketPhase.cyclePosition < 0.2 && marketPhase.momentum > -0.1) {
        action = 'BUY';
        confidence = Math.min(0.85, 0.5 + (0.5 * (1 - marketPhase.cyclePosition)));
        reason = 'Early cycle phase with improving momentum';
      } 
      // Late cycle caution
      else if (marketPhase.cyclePosition > 0.8 && marketPhase.momentum < 0.1) {
        action = 'SELL';
        confidence = Math.min(0.85, 0.5 + (0.5 * (marketPhase.cyclePosition - 0.5) / 0.5));
        reason = 'Late cycle phase with deteriorating momentum';
      }
      // Mid-cycle continuation
      else if (marketPhase.cyclePosition >= 0.2 && marketPhase.cyclePosition <= 0.8) {
        if (marketPhase.trend === 'up' && marketPhase.momentum > 0) {
          action = 'BUY';
          confidence = 0.7;
          reason = 'Mid-cycle uptrend with positive momentum';
        } else if (marketPhase.trend === 'down' && marketPhase.momentum < 0) {
          action = 'SELL';
          confidence = 0.7;
          reason = 'Mid-cycle downtrend with negative momentum';
        } else {
          reason = 'Mid-cycle phase with mixed signals';
        }
      }
      // Cycle reversal signals
      else if (marketPhase.reversalSignal === 'bullish') {
        action = 'BUY';
        confidence = 0.8;
        reason = 'Cycle reversal signal detected (bullish)';
      } else if (marketPhase.reversalSignal === 'bearish') {
        action = 'SELL';
        confidence = 0.8;
        reason = 'Cycle reversal signal detected (bearish)';
      } else {
        reason = 'No significant cycle signals detected';
      }
      
      return {
        agent: this.name,
        action,
        confidence: isNaN(confidence) ? 0.5 : confidence,
        reason,
        marketPhase: {
          position: marketPhase.cyclePosition,
          trend: marketPhase.trend,
          momentum: marketPhase.momentum,
          reversalSignal: marketPhase.reversalSignal,
          dominantCycle: cycles.dominantCycle
        }
      };
    } catch (error) {
      console.error('Error in MarketCycleAgent:', error);
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.1, 
        reason: 'Error in market cycle analysis',
        error: error.message
      };
    }
  }

  analyzeCycles(prices) {
    if (!prices || prices.length < 30) return { dominantCycle: 0, cycleStrength: 0 };
    
    // Calculate price changes
    const changes = [];
    for (let i = 1; i < prices.length; i++) {
      const change = (prices[i] - prices[i-1]) / prices[i-1];
      if (!isNaN(change)) {
        changes.push(change);
      }
    }
    
    // Look for cyclical patterns using autocorrelation
    const autocorrelations = this.calculateAutocorrelation(changes, 20);
    
    // Find the dominant cycle period
    let maxCorrelation = 0;
    let dominantCycle = 0;
    
    // Look for peaks in autocorrelation (indicating cycle periods)
    for (let i = 3; i < autocorrelations.length - 3; i++) {
      if (autocorrelations[i] > autocorrelations[i-1] && 
          autocorrelations[i] > autocorrelations[i+1] && 
          autocorrelations[i] > maxCorrelation) {
        maxCorrelation = autocorrelations[i];
        dominantCycle = i;
      }
    }
    
    return {
      dominantCycle: dominantCycle,
      cycleStrength: maxCorrelation,
      autocorrelations: autocorrelations.slice(0, 10)
    };
  }

  calculateAutocorrelation(data, maxLag) {
    if (!data || data.length === 0) return [];
    
    const n = data.length;
    const mean = data.reduce((sum, val) => sum + val, 0) / n;
    const autocorrelations = [];
    
    // Variance
    const variance = data.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / n;
    
    // Calculate autocorrelation for each lag
    for (let lag = 0; lag <= Math.min(maxLag, n - 1); lag++) {
      let covariance = 0;
      for (let i = 0; i < n - lag; i++) {
        covariance += (data[i] - mean) * (data[i + lag] - mean);
      }
      covariance /= n;
      
      const correlation = variance > 0 ? covariance / variance : 0;
      autocorrelations.push(!isNaN(correlation) ? correlation : 0);
    }
    
    return autocorrelations;
  }

  determineMarketPhase(cycles, currentPrice, prices) {
    if (!prices || prices.length < 10) {
      return {
        cyclePosition: 0.5,
        trend: 'neutral',
        momentum: 0,
        reversalSignal: 'none'
      };
    }
    
    // Calculate recent momentum (10-day)
    const recentPrices = prices.slice(-10);
    const momentum = recentPrices.length >= 2 ? 
      (recentPrices[recentPrices.length - 1] - recentPrices[0]) / recentPrices[0] : 0;
    
    // Determine trend
    let trend = 'neutral';
    if (momentum > 0.02) {
      trend = 'up';
    } else if (momentum < -0.02) {
      trend = 'down';
    }
    
    // Estimate cycle position (simplified)
    // In a real implementation, this would be more sophisticated
    const cycleLength = Math.max(10, cycles.dominantCycle || 20);
    const positionInCycle = prices.length % cycleLength;
    const cyclePosition = positionInCycle / cycleLength;
    
    // Look for reversal signals
    let reversalSignal = 'none';
    
    // Check for overextension (potential reversal)
    if (prices.length >= 20) {
      const recentHigh = Math.max(...prices.slice(-20));
      const recentLow = Math.min(...prices.slice(-20));
      const range = recentHigh - recentLow;
      
      if (range > 0) {
        const normalizedPosition = (currentPrice - recentLow) / range;
        
        // Overbought condition
        if (normalizedPosition > 0.8 && momentum < 0) {
          reversalSignal = 'bearish';
        } 
        // Oversold condition
        else if (normalizedPosition < 0.2 && momentum > 0) {
          reversalSignal = 'bullish';
        }
      }
    }
    
    return {
      cyclePosition: isNaN(cyclePosition) ? 0.5 : cyclePosition,
      trend: trend,
      momentum: isNaN(momentum) ? 0 : momentum,
      reversalSignal: reversalSignal
    };
  }
}

module.exports = { MarketCycleAgent };