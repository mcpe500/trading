const { Agent } = require('../agent');

class SupportResistanceAgent extends Agent {
  constructor(id) {
    super(id, 'Support Resistance Agent', 'Support & Resistance Levels');
  }

  makeDecision(symbol, historicalData, currentQuote) {
    try {
      if (!historicalData || historicalData.length < 10) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.5, 
          reason: 'Insufficient data for support/resistance analysis'
        };
      }

      // Validate that we have valid data
      const validData = historicalData.filter(day => 
        day && day.close !== undefined && day.close !== null &&
        day.high !== undefined && day.high !== null &&
        day.low !== undefined && day.low !== null
      );
      
      if (validData.length < 10) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.5, 
          reason: 'Insufficient valid price data'
        };
      }

      // Identify key support and resistance levels
      const levels = this.identifyKeyLevels(validData);
      
      // Get current price
      const currentPrice = currentQuote && currentQuote.price !== undefined ? 
        currentQuote.price : validData[validData.length - 1].close;
      
      // Find nearest support and resistance
      const nearestSupport = this.findNearestLevel(currentPrice, levels.supports, 'support');
      const nearestResistance = this.findNearestLevel(currentPrice, levels.resistances, 'resistance');
      
      // Calculate distances
      const distanceToSupport = nearestSupport && nearestSupport.price > 0 ? 
        (currentPrice - nearestSupport.price) / currentPrice : 0;
      const distanceToResistance = nearestResistance && nearestResistance.price > 0 ? 
        (nearestResistance.price - currentPrice) / currentPrice : 0;
      
      // Decision logic based on support/resistance
      let action = 'HOLD';
      let confidence = 0.5;
      let reason = '';
      
      // Near strong support with upward momentum
      if (nearestSupport && nearestSupport.strength > 0.7 && 
          distanceToSupport > 0 && distanceToSupport < 0.02) {
        action = 'BUY';
        confidence = Math.min(0.9, nearestSupport.strength);
        reason = 'Price near strong support level';
      } 
      // Near strong resistance with downward momentum
      else if (nearestResistance && nearestResistance.strength > 0.7 && 
               distanceToResistance > 0 && distanceToResistance < 0.02) {
        action = 'SELL';
        confidence = Math.min(0.9, nearestResistance.strength);
        reason = 'Price near strong resistance level';
      }
      // Breaking above resistance
      else if (nearestResistance && nearestResistance.price > 0 && 
               currentPrice > nearestResistance.price * 1.005) {
        action = 'BUY';
        confidence = Math.min(0.85, 0.5 + (nearestResistance.strength / 2));
        reason = 'Price breaking above resistance level';
      }
      // Breaking below support
      else if (nearestSupport && nearestSupport.price > 0 && 
               currentPrice < nearestSupport.price * 0.995) {
        action = 'SELL';
        confidence = Math.min(0.85, 0.5 + (nearestSupport.strength / 2));
        reason = 'Price breaking below support level';
      }
      // Bouncing from support
      else if (validData.length >= 2 && 
               validData[validData.length - 2].close < currentPrice &&
               nearestSupport && nearestSupport.price > 0 &&
               validData[validData.length - 2].close < nearestSupport.price &&
               currentPrice > nearestSupport.price) {
        action = 'BUY';
        confidence = 0.75;
        reason = 'Price bouncing from support level';
      }
      // Rejected at resistance
      else if (validData.length >= 2 && 
               validData[validData.length - 2].close > currentPrice &&
               nearestResistance && nearestResistance.price > 0 &&
               validData[validData.length - 2].close > nearestResistance.price &&
               currentPrice < nearestResistance.price) {
        action = 'SELL';
        confidence = 0.75;
        reason = 'Price rejected at resistance level';
      }
      else {
        reason = 'No significant support/resistance signals detected';
      }
      
      return {
        agent: this.name,
        action,
        confidence: isNaN(confidence) ? 0.5 : confidence,
        reason,
        levels: {
          supports: levels.supports.slice(0, 3),
          resistances: levels.resistances.slice(0, 3),
          nearestSupport: nearestSupport ? {
            price: nearestSupport.price,
            strength: nearestSupport.strength,
            distance: distanceToSupport
          } : null,
          nearestResistance: nearestResistance ? {
            price: nearestResistance.price,
            strength: nearestResistance.strength,
            distance: distanceToResistance
          } : null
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

  identifyKeyLevels(data) {
    if (!data || data.length < 10) return { supports: [], resistances: [] };
    
    const prices = data.map(day => day.close);
    const highs = data.map(day => day.high);
    const lows = data.map(day => day.low);
    
    // Find local peaks and troughs
    const peaks = this.findPeaks(highs);
    const troughs = this.findTroughs(lows);
    
    // Score levels based on frequency and recency
    const supportLevels = this.scoreLevels(troughs, prices, data);
    const resistanceLevels = this.scoreLevels(peaks, prices, data);
    
    // Sort by strength
    supportLevels.sort((a, b) => b.strength - a.strength);
    resistanceLevels.sort((a, b) => b.strength - a.strength);
    
    return {
      supports: supportLevels,
      resistances: resistanceLevels
    };
  }

  findPeaks(data) {
    const peaks = [];
    for (let i = 1; i < data.length - 1; i++) {
      if (data[i] > data[i-1] && data[i] > data[i+1] && !isNaN(data[i])) {
        peaks.push({ index: i, price: data[i] });
      }
    }
    return peaks;
  }

  findTroughs(data) {
    const troughs = [];
    for (let i = 1; i < data.length - 1; i++) {
      if (data[i] < data[i-1] && data[i] < data[i+1] && !isNaN(data[i])) {
        troughs.push({ index: i, price: data[i] });
      }
    }
    return troughs;
  }

  scoreLevels(levels, prices, data) {
    const scoredLevels = [];
    const dataSize = data.length;
    
    // Group similar levels (within 1% of each other)
    const groupedLevels = this.groupSimilarLevels(levels, prices);
    
    for (const group of groupedLevels) {
      let strength = 0;
      let totalPrice = 0;
      
      // Score based on number of touches
      strength += group.length * 0.3;
      
      // Score based on recency (more recent touches are stronger)
      for (const level of group) {
        const recencyFactor = (level.index + 1) / dataSize;
        strength += 0.2 * recencyFactor;
        totalPrice += level.price;
      }
      
      // Average price of the group
      const avgPrice = group.length > 0 ? totalPrice / group.length : 0;
      
      // Cap strength at 1.0
      strength = Math.min(1.0, strength);
      
      if (avgPrice > 0) {
        scoredLevels.push({
          price: avgPrice,
          strength: strength,
          touches: group.length
        });
      }
    }
    
    return scoredLevels;
  }

  groupSimilarLevels(levels, prices) {
    const groups = [];
    const threshold = 0.01; // 1% threshold
    
    for (const level of levels) {
      if (isNaN(level.price) || level.price <= 0) continue;
      
      let foundGroup = false;
      
      for (const group of groups) {
        const avgPrice = group.reduce((sum, l) => sum + l.price, 0) / group.length;
        const priceDiff = avgPrice > 0 ? Math.abs(level.price - avgPrice) / avgPrice : 0;
        
        if (priceDiff <= threshold) {
          group.push(level);
          foundGroup = true;
          break;
        }
      }
      
      if (!foundGroup) {
        groups.push([level]);
      }
    }
    
    return groups;
  }

  findNearestLevel(currentPrice, levels, type) {
    if (!levels || levels.length === 0) return null;
    
    let nearest = null;
    let minDistance = Infinity;
    
    for (const level of levels) {
      if (level.price > 0) {
        const distance = Math.abs(currentPrice - level.price);
        if (distance < minDistance) {
          minDistance = distance;
          nearest = level;
        }
      }
    }
    
    return nearest;
  }
}

module.exports = { SupportResistanceAgent };