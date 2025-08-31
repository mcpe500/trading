const { Agent } = require('./agent');

class ElliottWaveAgent extends Agent {
  constructor(id) {
    super(id, 'Elliott Wave Agent', 'Wave Patterns');
    this.minWavePoints = 5; // Minimum points to identify a wave pattern
  }

  makeDecision(symbol, historicalData, currentQuote) {
    try {
      if (!historicalData || historicalData.length < 20) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.3, 
          reason: 'Insufficient data for Elliott Wave analysis'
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
          reason: 'Insufficient valid data for Elliott Wave analysis'
        };
      }

      // Extract prices
      const prices = validData.map(day => day.close);
      
      // Identify potential wave patterns
      const waveAnalysis = this.analyzeWaves(prices);
      
      // Current price
      const currentPrice = currentQuote && currentQuote.price !== undefined ? 
        currentQuote.price : prices[prices.length - 1];
      
      // Determine action based on wave analysis
      let action = 'HOLD';
      let confidence = 0.5;
      let reason = 'No clear Elliott Wave pattern identified';
      
      // Check for completed wave patterns
      if (waveAnalysis.pattern && waveAnalysis.pattern !== 'none') {
        if (waveAnalysis.pattern === 'bullish') {
          action = 'BUY';
          confidence = Math.min(0.9, 0.7 + waveAnalysis.strength * 0.2);
          reason = `Bullish Elliott Wave pattern detected: ${waveAnalysis.description}`;
        } else if (waveAnalysis.pattern === 'bearish') {
          action = 'SELL';
          confidence = Math.min(0.9, 0.7 + waveAnalysis.strength * 0.2);
          reason = `Bearish Elliott Wave pattern detected: ${waveAnalysis.description}`;
        }
      }
      
      // Check for wave extensions or failures
      if (waveAnalysis.extension) {
        if (waveAnalysis.extension.type === 'bullish') {
          action = 'BUY';
          confidence = Math.min(0.85, confidence + 0.1);
          reason += `. Wave extension suggesting continued bullish momentum`;
        } else if (waveAnalysis.extension.type === 'bearish') {
          action = 'SELL';
          confidence = Math.min(0.85, confidence + 0.1);
          reason += `. Wave extension suggesting continued bearish momentum`;
        }
      }
      
      return {
        agent: this.name,
        action,
        confidence: isNaN(confidence) ? 0.5 : confidence,
        reason,
        waves: waveAnalysis
      };
    } catch (error) {
      console.error('Error in ElliottWaveAgent:', error);
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.1, 
        reason: 'Error in Elliott Wave analysis',
        error: error.message
      };
    }
  }

  analyzeWaves(prices) {
    if (prices.length < 10) {
      return { pattern: 'none', strength: 0, description: 'Insufficient data' };
    }
    
    // Find peaks and troughs
    const peaks = this.findPeaks(prices);
    const troughs = this.findTroughs(prices);
    
    // Combine and sort all significant points
    const points = [...peaks, ...troughs]
      .map(point => ({ ...point, type: peaks.includes(point) ? 'peak' : 'trough' }))
      .sort((a, b) => a.index - b.index);
    
    // Check for 5-wave impulse pattern (1, 2, 3, 4, 5)
    const impulsePattern = this.checkImpulsePattern(points, prices);
    
    // Check for 3-wave corrective pattern (A, B, C)
    const correctivePattern = this.checkCorrectivePattern(points, prices);
    
    // Determine which pattern is stronger
    if (impulsePattern.strength > correctivePattern.strength) {
      return {
        pattern: impulsePattern.trend,
        strength: impulsePattern.strength,
        description: impulsePattern.description,
        points: impulsePattern.points,
        extension: this.checkWaveExtension(impulsePattern, prices)
      };
    } else if (correctivePattern.strength > 0) {
      return {
        pattern: correctivePattern.trend,
        strength: correctivePattern.strength,
        description: correctivePattern.description,
        points: correctivePattern.points,
        extension: this.checkWaveExtension(correctivePattern, prices)
      };
    }
    
    return {
      pattern: 'none',
      strength: 0,
      description: 'No clear wave pattern',
      points: [],
      extension: null
    };
  }

  findPeaks(prices) {
    const peaks = [];
    for (let i = 1; i < prices.length - 1; i++) {
      if (prices[i] > prices[i-1] && prices[i] > prices[i+1]) {
        peaks.push({ index: i, value: prices[i] });
      }
    }
    return peaks;
  }

  findTroughs(prices) {
    const troughs = [];
    for (let i = 1; i < prices.length - 1; i++) {
      if (prices[i] < prices[i-1] && prices[i] < prices[i+1]) {
        troughs.push({ index: i, value: prices[i] });
      }
    }
    return troughs;
  }

  checkImpulsePattern(points, prices) {
    if (points.length < 5) {
      return { trend: 'none', strength: 0, description: 'Insufficient points', points: [] };
    }
    
    // Look for 5 consecutive points that form an impulse pattern
    for (let i = 0; i <= points.length - 5; i++) {
      const wave1 = points[i];
      const wave2 = points[i+1];
      const wave3 = points[i+2];
      const wave4 = points[i+3];
      const wave5 = points[i+4];
      
      // Check if we have alternating peak/trough pattern
      const isUpTrend = wave1.type === 'trough' && wave2.type === 'peak' && 
                        wave3.type === 'trough' && wave4.type === 'peak' && 
                        wave5.type === 'trough';
      
      const isDownTrend = wave1.type === 'peak' && wave2.type === 'trough' && 
                          wave3.type === 'peak' && wave4.type === 'trough' && 
                          wave5.type === 'peak';
      
      if (isUpTrend || isDownTrend) {
        // Check wave relationships (Elliott Wave rules)
        const wave1Move = Math.abs(wave2.value - wave1.value);
        const wave2Move = Math.abs(wave3.value - wave2.value);
        const wave3Move = Math.abs(wave4.value - wave3.value);
        const wave4Move = Math.abs(wave5.value - wave4.value);
        
        // Wave 3 should be the longest
        const wave3IsLongest = wave3Move > wave1Move && wave3Move > wave5Move;
        
        // Wave 2 should not retrace more than 100% of wave 1
        const wave2Retracement = wave2Move / wave1Move;
        const validWave2 = wave2Retracement <= 1.0;
        
        // Wave 4 should not overlap with wave 1
        const noOverlap = isUpTrend ? 
          (wave4.value > wave2.value) : 
          (wave4.value < wave2.value);
        
        if (wave3IsLongest && validWave2 && noOverlap) {
          const strength = this.calculatePatternStrength(
            [wave1Move, wave2Move, wave3Move, wave4Move], 
            isUpTrend ? 'up' : 'down'
          );
          
          return {
            trend: isUpTrend ? 'bullish' : 'bearish',
            strength: isNaN(strength) ? 0.5 : strength,
            description: isUpTrend ? 
              '5-wave bullish impulse pattern' : 
              '5-wave bearish impulse pattern',
            points: [wave1, wave2, wave3, wave4, wave5]
          };
        }
      }
    }
    
    return { trend: 'none', strength: 0, description: 'No valid impulse pattern', points: [] };
  }

  checkCorrectivePattern(points, prices) {
    if (points.length < 3) {
      return { trend: 'none', strength: 0, description: 'Insufficient points', points: [] };
    }
    
    // Look for 3 consecutive points that form a corrective pattern
    for (let i = 0; i <= points.length - 3; i++) {
      const waveA = points[i];
      const waveB = points[i+1];
      const waveC = points[i+2];
      
      // Check if we have alternating peak/trough pattern
      const isUpCorrection = waveA.type === 'peak' && waveB.type === 'trough' && waveC.type === 'peak';
      const isDownCorrection = waveA.type === 'trough' && waveB.type === 'peak' && waveC.type === 'trough';
      
      if (isUpCorrection || isDownCorrection) {
        // Check corrective wave relationships
        const waveAMove = Math.abs(waveB.value - waveA.value);
        const waveBMove = Math.abs(waveC.value - waveB.value);
        const waveCMove = Math.abs(prices[prices.length - 1] - waveC.value);
        
        // In a corrective pattern, wave B typically retraces 38.2% to 78.6% of wave A
        const bRetracement = waveBMove / waveAMove;
        const validB = bRetracement >= 0.382 && bRetracement <= 0.786;
        
        const strength = validB ? 0.7 : 0.4;
        
        return {
          trend: isUpCorrection ? 'bullish' : 'bearish',
          strength: isNaN(strength) ? 0.5 : strength,
          description: isUpCorrection ? 
            '3-wave bullish corrective pattern (A-B-C)' : 
            '3-wave bearish corrective pattern (A-B-C)',
          points: [waveA, waveB, waveC]
        };
      }
    }
    
    return { trend: 'none', strength: 0, description: 'No valid corrective pattern', points: [] };
  }

  calculatePatternStrength(moves, direction) {
    if (moves.length < 4) return 0.5;
    
    const [move1, move2, move3, move4] = moves;
    
    // Check if wave relationships follow typical ratios (0.618, 1.618)
    const ratio1 = move2 / move1; // Wave 2 retracement of wave 1
    const ratio2 = move3 / move1; // Wave 3 extension of wave 1
    const ratio3 = move4 / move3; // Wave 4 retracement of wave 3
    
    // Ideal ratios for Elliott Waves
    const idealRatio1 = 0.618; // Wave 2 typically retraces 61.8% of wave 1
    const idealRatio2 = 1.618; // Wave 3 typically extends 161.8% of wave 1
    const idealRatio3 = 0.382; // Wave 4 typically retraces 38.2% of wave 3
    
    // Calculate deviation from ideal ratios
    const deviation1 = Math.abs(ratio1 - idealRatio1) / idealRatio1;
    const deviation2 = Math.abs(ratio2 - idealRatio2) / idealRatio2;
    const deviation3 = Math.abs(ratio3 - idealRatio3) / idealRatio3;
    
    // Strength is inversely related to deviation (lower deviation = higher strength)
    const avgDeviation = (deviation1 + deviation2 + deviation3) / 3;
    const strength = Math.max(0.1, 1 - avgDeviation);
    
    return strength;
  }

  checkWaveExtension(pattern, prices) {
    if (!pattern.points || pattern.points.length === 0) return null;
    
    const lastPoint = pattern.points[pattern.points.length - 1];
    const currentPrice = prices[prices.length - 1];
    
    // Check if price has extended beyond the expected end of the pattern
    if (pattern.trend === 'bullish') {
      const expectedEnd = lastPoint.value * 1.618; // Fibonacci extension
      if (currentPrice > expectedEnd) {
        return {
          type: 'bullish',
          description: 'Price extended beyond expected bullish wave target'
        };
      }
    } else if (pattern.trend === 'bearish') {
      const expectedEnd = lastPoint.value * 0.618; // Fibonacci retracement
      if (currentPrice < expectedEnd) {
        return {
          type: 'bearish',
          description: 'Price extended beyond expected bearish wave target'
        };
      }
    }
    
    return null;
  }
}

module.exports = { ElliottWaveAgent };