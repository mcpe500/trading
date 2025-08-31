const { Agent } = require('./agent');

class SupportResistanceAgent extends Agent {
  constructor(id) {
    super(id, 'Support Resistance Agent', 'Key Levels');
    this.lookbackPeriod = 50; // Look at 50 days of data
    this.thresholdPercent = 0.01; // 1% threshold for level detection
  }

  makeDecision(symbol, historicalData, currentQuote) {
    try {
      if (!historicalData || historicalData.length < 20) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.3, 
          reason: 'Insufficient data for support/resistance analysis'
        };
      }

      // Validate that we have valid close prices
      const validData = historicalData.filter(day => 
        day && day.close !== undefined && day.close !== null
      );
      
      if (validData.length < 20) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.3, 
          reason: 'Insufficient valid data for support/resistance analysis'
        };
      }

      // Use last N days for analysis
      const analysisData = validData.slice(-Math.min(this.lookbackPeriod, validData.length));
      const prices = analysisData.map(day => day.close);
      
      // Current price
      const currentPrice = currentQuote && currentQuote.price !== undefined ? 
        currentQuote.price : prices[prices.length - 1];
      
      // Identify support and resistance levels
      const supportLevels = this.findSupportLevels(prices);
      const resistanceLevels = this.findResistanceLevels(prices);
      
      // Find nearest support and resistance levels
      const nearestSupport = this.findNearestLevel(currentPrice, supportLevels, 'support');
      const nearestResistance = this.findNearestLevel(currentPrice, resistanceLevels, 'resistance');
      
      // Determine action based on proximity to levels
      let action = 'HOLD';
      let confidence = 0.5;
      let reason = 'Price not near key support/resistance levels';
      
      // Check if price is near support
      if (nearestSupport.distancePercent <= this.thresholdPercent) {
        action = 'BUY';
        confidence = Math.min(0.85, 0.6 + (this.thresholdPercent - nearestSupport.distancePercent) * 10);
        reason = `Price near support level at $${nearestSupport.level.toFixed(2)} - potential bounce`;
      }
      // Check if price is near resistance
      else if (nearestResistance.distancePercent <= this.thresholdPercent) {
        action = 'SELL';
        confidence = Math.min(0.85, 0.6 + (this.thresholdPercent - nearestResistance.distancePercent) * 10);
        reason = `Price near resistance level at $${nearestResistance.level.toFixed(2)} - potential rejection`;
      }
      // Check for breakout patterns
      else {
        const breakout = this.checkBreakout(currentPrice, prices, supportLevels, resistanceLevels);
        if (breakout.signal !== 'HOLD') {
          action = breakout.signal;
          confidence = breakout.confidence;
          reason = breakout.reason;
        }
      }
      
      // Check for support/resistance convergence (stronger signals)
      const convergence = this.checkConvergence(currentPrice, supportLevels, resistanceLevels);
      if (convergence.signal !== 'HOLD') {
        action = convergence.signal;
        confidence = Math.min(0.95, confidence + 0.1);
        reason += `. ${convergence.reason}`;
      }
      
      return {
        agent: this.name,
        action,
        confidence: isNaN(confidence) ? 0.5 : confidence,
        reason,
        levels: {
          supports: supportLevels,
          resistances: resistanceLevels,
          nearestSupport: nearestSupport,
          nearestResistance: nearestResistance,
          currentPrice: isNaN(currentPrice) ? 0 : currentPrice
        }
      };
    } catch (error) {
      console.error('Error in SupportResistanceAgent:', error);
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.1, 
        reason: 'Error in support/resistance analysis',
        error: error.message
      };
    }
  }

  findSupportLevels(prices) {
    const supports = [];
    
    // Find local lows (points where price is lower than surrounding points)
    for (let i = 2; i < prices.length - 2; i++) {
      const current = prices[i];
      const prev1 = prices[i-1];
      const prev2 = prices[i-2];
      const next1 = prices[i+1];
      const next2 = prices[i+2];
      
      // Check if current point is a local low
      if (current < prev1 && current < prev2 && current < next1 && current < next2) {
        // Check if this level has been tested multiple times (more significant)
        const testCount = this.countTouches(prices, current, i);
        if (testCount >= 2) { // Only consider levels that have been tested at least twice
          supports.push({
            level: current,
            strength: testCount,
            index: i
          });
        }
      }
    }
    
    // Sort by strength (number of touches) and remove duplicates
    supports.sort((a, b) => b.strength - a.strength);
    
    // Remove similar levels (within 1% of each other)
    const uniqueSupports = [];
    for (const support of supports) {
      const isSimilar = uniqueSupports.some(s => 
        Math.abs(s.level - support.level) / support.level < 0.01
      );
      
      if (!isSimilar) {
        uniqueSupports.push(support);
      }
    }
    
    return uniqueSupports.slice(0, 5); // Return top 5 support levels
  }

  findResistanceLevels(prices) {
    const resistances = [];
    
    // Find local highs (points where price is higher than surrounding points)
    for (let i = 2; i < prices.length - 2; i++) {
      const current = prices[i];
      const prev1 = prices[i-1];
      const prev2 = prices[i-2];
      const next1 = prices[i+1];
      const next2 = prices[i+2];
      
      // Check if current point is a local high
      if (current > prev1 && current > prev2 && current > next1 && current > next2) {
        // Check if this level has been tested multiple times (more significant)
        const testCount = this.countTouches(prices, current, i);
        if (testCount >= 2) { // Only consider levels that have been tested at least twice
          resistances.push({
            level: current,
            strength: testCount,
            index: i
          });
        }
      }
    }
    
    // Sort by strength (number of touches) and remove duplicates
    resistances.sort((a, b) => b.strength - a.strength);
    
    // Remove similar levels (within 1% of each other)
    const uniqueResistances = [];
    for (const resistance of resistances) {
      const isSimilar = uniqueResistances.some(r => 
        Math.abs(r.level - resistance.level) / resistance.level < 0.01
      );
      
      if (!isSimilar) {
        uniqueResistances.push(resistance);
      }
    }
    
    return uniqueResistances.slice(0, 5); // Return top 5 resistance levels
  }

  countTouches(prices, level, index) {
    let touches = 1; // Count the level itself
    
    // Count previous touches of this level
    for (let i = 0; i < index; i++) {
      const price = prices[i];
      if (Math.abs(price - level) / level < 0.005) { // Within 0.5%
        touches++;
      }
    }
    
    return touches;
  }

  findNearestLevel(currentPrice, levels, type) {
    if (levels.length === 0) {
      return {
        level: 0,
        distance: Infinity,
        distancePercent: Infinity
      };
    }
    
    let nearest = levels[0];
    let minDistance = Math.abs(currentPrice - nearest.level);
    
    for (let i = 1; i < levels.length; i++) {
      const distance = Math.abs(currentPrice - levels[i].level);
      if (distance < minDistance) {
        minDistance = distance;
        nearest = levels[i];
      }
    }
    
    return {
      level: nearest.level,
      distance: minDistance,
      distancePercent: minDistance / currentPrice,
      strength: nearest.strength
    };
  }

  checkBreakout(currentPrice, prices, supportLevels, resistanceLevels) {
    if (prices.length < 10) return { signal: 'HOLD', confidence: 0.5, reason: '' };
    
    // Get recent price action (last 5 days)
    const recentPrices = prices.slice(-5);
    
    // Check for resistance breakout
    const nearestResistance = this.findNearestLevel(currentPrice, resistanceLevels, 'resistance');
    if (nearestResistance.distancePercent <= this.thresholdPercent * 2) {
      // Check if price has moved significantly above resistance
      const resistanceBreakout = currentPrice > nearestResistance.level * 1.01; // 1% above resistance
      if (resistanceBreakout) {
        return {
          signal: 'BUY',
          confidence: 0.8,
          reason: `Breakout above resistance level at $${nearestResistance.level.toFixed(2)}`
        };
      }
    }
    
    // Check for support breakdown
    const nearestSupport = this.findNearestLevel(currentPrice, supportLevels, 'support');
    if (nearestSupport.distancePercent <= this.thresholdPercent * 2) {
      // Check if price has moved significantly below support
      const supportBreakdown = currentPrice < nearestSupport.level * 0.99; // 1% below support
      if (supportBreakdown) {
        return {
          signal: 'SELL',
          confidence: 0.8,
          reason: `Breakdown below support level at $${nearestSupport.level.toFixed(2)}`
        };
      }
    }
    
    return { signal: 'HOLD', confidence: 0.5, reason: '' };
  }

  checkConvergence(currentPrice, supportLevels, resistanceLevels) {
    // Check for multiple support levels clustering together (strong support zone)
    if (supportLevels.length >= 3) {
      // Sort by level value
      const sortedSupports = [...supportLevels].sort((a, b) => a.level - b.level);
      
      // Check if top 3 supports are close together
      const top3 = sortedSupports.slice(0, 3);
      const range = top3[top3.length - 1].level - top3[0].level;
      const avgLevel = top3.reduce((sum, s) => sum + s.level, 0) / top3.length;
      
      // If range is less than 2% of average level, it's a strong support zone
      if (range / avgLevel < 0.02) {
        const distanceToZone = Math.abs(currentPrice - avgLevel) / currentPrice;
        if (distanceToZone <= this.thresholdPercent * 2) {
          return {
            signal: 'BUY',
            reason: 'Strong support zone convergence detected'
          };
        }
      }
    }
    
    // Check for multiple resistance levels clustering together (strong resistance zone)
    if (resistanceLevels.length >= 3) {
      // Sort by level value
      const sortedResistances = [...resistanceLevels].sort((a, b) => a.level - b.level);
      
      // Check if bottom 3 resistances are close together
      const bottom3 = sortedResistances.slice(-3);
      const range = bottom3[bottom3.length - 1].level - bottom3[0].level;
      const avgLevel = bottom3.reduce((sum, r) => sum + r.level, 0) / bottom3.length;
      
      // If range is less than 2% of average level, it's a strong resistance zone
      if (range / avgLevel < 0.02) {
        const distanceToZone = Math.abs(currentPrice - avgLevel) / currentPrice;
        if (distanceToZone <= this.thresholdPercent * 2) {
          return {
            signal: 'SELL',
            reason: 'Strong resistance zone convergence detected'
          };
        }
      }
    }
    
    return { signal: 'HOLD', reason: '' };
  }
}

module.exports = { SupportResistanceAgent };