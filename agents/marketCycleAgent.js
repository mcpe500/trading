const { Agent } = require('./agent');

class MarketCycleAgent extends Agent {
  constructor(id) {
    super(id, 'Market Cycle Agent', 'Market Cycle Analysis');
    this.cyclePeriods = [5, 10, 20, 50, 100]; // Different cycle periods to analyze
    this.sectorCorrelations = {
      'Technology': ['QQQ', 'VGT', 'XLK'],
      'Financials': ['XLF', 'VFH', 'KRE'],
      'Healthcare': ['XLV', 'VHT', 'IBB'],
      'Consumer': ['XLP', 'VDC', 'XLY'],
      'Energy': ['XLE', 'VDE', 'IEO'],
      ' Industrials': ['XLI', 'VIS', 'IYT']
    };
  }

  makeDecision(symbol, historicalData, currentQuote) {
    try {
      if (!historicalData || historicalData.length < 50) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.3, 
          reason: 'Insufficient data for market cycle analysis'
        };
      }

      // Validate that we have valid close prices
      const validData = historicalData.filter(day => 
        day && day.close !== undefined && day.close !== null
      );
      
      if (validData.length < 50) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.3, 
          reason: 'Insufficient valid data for market cycle analysis'
        };
      }

      // Extract prices
      const prices = validData.map(day => day.close);
      
      // Current price
      const currentPrice = currentQuote && currentQuote.price !== undefined ? 
        currentQuote.price : prices[prices.length - 1];
      
      // Analyze multiple cycle periods
      const cycleAnalysis = this.analyzeCycles(prices);
      
      // Analyze market positioning
      const marketPositioning = this.analyzeMarketPositioning(prices, currentPrice);
      
      // Determine action based on cycle analysis
      let action = 'HOLD';
      let confidence = 0.5;
      let reason = 'Neutral market cycle position';
      
      // Combine cycle signals
      const combinedSignal = this.combineCycleSignals(cycleAnalysis, marketPositioning);
      
      if (combinedSignal.signal === 'BUY') {
        action = 'BUY';
        confidence = Math.min(0.9, 0.7 + combinedSignal.strength * 0.2);
        reason = `Bullish market cycle detected: ${combinedSignal.reason}`;
      } else if (combinedSignal.signal === 'SELL') {
        action = 'SELL';
        confidence = Math.min(0.9, 0.7 + combinedSignal.strength * 0.2);
        reason = `Bearish market cycle detected: ${combinedSignal.reason}`;
      } else {
        confidence = 0.5 + combinedSignal.strength * 0.2;
        reason = combinedSignal.reason;
      }
      
      return {
        agent: this.name,
        action,
        confidence: isNaN(confidence) ? 0.5 : confidence,
        reason,
        marketCycle: {
          cycleAnalysis,
          marketPositioning,
          combinedSignal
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
    const results = {};
    
    this.cyclePeriods.forEach(period => {
      if (prices.length >= period * 2) {
        // Get recent data for this period
        const recentPrices = prices.slice(-period);
        const earlierPrices = prices.slice(-(period * 2), -period);
        
        // Calculate averages
        const recentAvg = recentPrices.reduce((sum, price) => sum + price, 0) / recentPrices.length;
        const earlierAvg = earlierPrices.reduce((sum, price) => sum + price, 0) / earlierPrices.length;
        
        // Calculate momentum
        const momentum = ((recentAvg - earlierAvg) / earlierAvg) * 100;
        
        // Calculate volatility for this period
        const volatility = this.calculateVolatility(recentPrices);
        
        // Determine trend
        let trend = 'neutral';
        let strength = 0;
        
        if (momentum > 2) {
          trend = 'bullish';
          strength = Math.min(1, momentum / 10);
        } else if (momentum < -2) {
          trend = 'bearish';
          strength = Math.min(1, Math.abs(momentum) / 10);
        }
        
        results[period] = {
          momentum: isNaN(momentum) ? 0 : momentum,
          volatility: isNaN(volatility) ? 0 : volatility,
          trend,
          strength: isNaN(strength) ? 0 : strength,
          recentAverage: isNaN(recentAvg) ? 0 : recentAvg,
          earlierAverage: isNaN(earlierAvg) ? 0 : earlierAvg
        };
      }
    });
    
    return results;
  }

  analyzeMarketPositioning(prices, currentPrice) {
    if (prices.length < 20) return { position: 'unknown', percentile: 50 };
    
    // Find recent high and low
    const recentPrices = prices.slice(-20);
    const high = Math.max(...recentPrices);
    const low = Math.min(...recentPrices);
    
    // Calculate current position within recent range
    const range = high - low;
    const position = range !== 0 ? ((currentPrice - low) / range) * 100 : 50;
    
    // Determine market positioning
    let marketPosition = 'neutral';
    if (position > 80) {
      marketPosition = 'overbought';
    } else if (position < 20) {
      marketPosition = 'oversold';
    } else if (position > 60) {
      marketPosition = 'bullish';
    } else if (position < 40) {
      marketPosition = 'bearish';
    }
    
    return {
      position: marketPosition,
      percentile: isNaN(position) ? 50 : position,
      high: isNaN(high) ? 0 : high,
      low: isNaN(low) ? 0 : low,
      current: isNaN(currentPrice) ? 0 : currentPrice
    };
  }

  combineCycleSignals(cycleAnalysis, marketPositioning) {
    let buySignals = 0;
    let sellSignals = 0;
    let totalSignals = 0;
    let totalStrength = 0;
    
    // Analyze cycle trends
    Object.keys(cycleAnalysis).forEach(period => {
      const cycle = cycleAnalysis[period];
      totalSignals++;
      
      if (cycle.trend === 'bullish') {
        buySignals++;
        totalStrength += cycle.strength;
      } else if (cycle.trend === 'bearish') {
        sellSignals++;
        totalStrength += cycle.strength;
      }
    });
    
    // Analyze market positioning
    totalSignals++;
    if (marketPositioning.position === 'oversold' || marketPositioning.position === 'bullish') {
      buySignals++;
      totalStrength += 0.5;
    } else if (marketPositioning.position === 'overbought' || marketPositioning.position === 'bearish') {
      sellSignals++;
      totalStrength += 0.5;
    }
    
    // Calculate average strength
    const avgStrength = totalSignals > 0 ? totalStrength / totalSignals : 0;
    
    // Determine combined signal
    if (buySignals > sellSignals && buySignals / totalSignals > 0.6) {
      return {
        signal: 'BUY',
        strength: Math.min(1, avgStrength),
        reason: 'Multiple bullish cycle signals with strong momentum'
      };
    } else if (sellSignals > buySignals && sellSignals / totalSignals > 0.6) {
      return {
        signal: 'SELL',
        strength: Math.min(1, avgStrength),
        reason: 'Multiple bearish cycle signals with strong momentum'
      };
    } else if (buySignals > 0 || sellSignals > 0) {
      return {
        signal: 'HOLD',
        strength: Math.min(0.7, avgStrength),
        reason: 'Mixed cycle signals with moderate momentum'
      };
    }
    
    return {
      signal: 'HOLD',
      strength: 0.3,
      reason: 'No clear cycle signals'
    };
  }

  calculateVolatility(prices) {
    if (prices.length < 2) return 0;
    
    // Calculate returns
    const returns = [];
    for (let i = 1; i < prices.length; i++) {
      const returnPct = (prices[i] - prices[i-1]) / prices[i-1];
      returns.push(returnPct);
    }
    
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

module.exports = { MarketCycleAgent };