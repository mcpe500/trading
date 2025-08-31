const { TrendAnalysisAgent } = require('./trendAnalysisAgent');
const { RiskManagementAgent } = require('./riskManagementAgent');
const { SentimentAnalysisAgent } = require('./sentimentAnalysisAgent');
const { AdaptiveNeuralNetworkAgent } = require('./adaptiveNeuralNetworkAgent');
const { FundamentalAnalysisAgent } = require('./fundamentalAnalysisAgent');
const { PatternRecognitionAgent } = require('./patternRecognitionAgent');
const { CorrelationAnalysisAgent } = require('./correlationAnalysisAgent');
const { VolatilityForecastingAgent } = require('./volatilityForecastingAgent');
const { FibonacciRetracementAgent } = require('./fibonacciRetracementAgent');
const { MomentumDivergenceAgent } = require('./momentumDivergenceAgent');
const { VolumeAnalysisAgent } = require('./volumeAnalysisAgent');
const { CandlestickPatternAgent } = require('./candlestickPatternAgent');
const { SupportResistanceAgent } = require('./supportResistanceAgent');
const { MACDAgent } = require('./macdAgent');
const { MarketCycleAgent } = require('./marketCycleAgent');
const { MeanReversionAgent } = require('./meanReversionAgent');
const fs = require('fs');
const path = require('path');

class MultiAgentSystem {
  constructor() {
    this.agents = [
      new TrendAnalysisAgent('TA001'),
      new SentimentAnalysisAgent('SA001'),
      new AdaptiveNeuralNetworkAgent('ANNA001'),
      new FundamentalAnalysisAgent('FA001'),
      new PatternRecognitionAgent('PR001'),
      new CorrelationAnalysisAgent('CA001'),
      new VolatilityForecastingAgent('VF001'),
      new FibonacciRetracementAgent('FRA001'),
      new MomentumDivergenceAgent('MDA001'),
      new VolumeAnalysisAgent('VA001'),
      new CandlestickPatternAgent('CPA001'),
      new SupportResistanceAgent('SRA001'),
      new MACDAgent('MA001'),
      new MarketCycleAgent('MCA001'),
      new MeanReversionAgent('MRA001'),
      new RiskManagementAgent('RM001')
    ];
    
    this.decisionHistory = [];
    this.logFile = path.join(__dirname, '..', 'logs', 'trading_decisions.log');
    
    // Create logs directory if it doesn't exist
    const logsDir = path.join(__dirname, '..', 'logs');
    if (!fs.existsSync(logsDir)) {
      fs.mkdirSync(logsDir, { recursive: true });
    }
    
    // Log that the system was initialized
    this.logDecision(`[${new Date().toISOString()}] MultiAgentSystem initialized with ${this.agents.length} agents`);
    
    // Agent weights based on their importance and reliability
    this.agentWeights = {
      'Adaptive Neural Network Agent': 1.5,
      'Trend Analysis Agent': 1.4,
      'Support Resistance Agent': 1.3,
      'Momentum Divergence Agent': 1.3,
      'MACD Agent': 1.2,
      'Mean Reversion Agent': 1.2,
      'Fibonacci Retracement Agent': 1.2,
      'Candlestick Pattern Agent': 1.1,
      'Volume Analysis Agent': 1.1,
      'Pattern Recognition Agent': 1.1,
      'Market Cycle Agent': 1.0,
      'Volatility Forecasting Agent': 1.0,
      'Correlation Analysis Agent': 0.9,
      'Sentiment Analysis Agent': 0.9,
      'Fundamental Analysis Agent': 0.8,
      'Risk Management Agent': 1.4 // Applied separately but important for reference
    };
  }

  async makeDecision(symbol, historicalData, currentQuote) {
    try {
      // Log the start of decision making
      this.logDecision(`[${new Date().toISOString()}] Starting decision process for ${symbol}`);
      
      // Get decisions from all agents (except risk management)
      const agentPromises = this.agents
        .filter(agent => !(agent instanceof RiskManagementAgent))
        .map(agent => {
          // Handle both sync and async makeDecision methods
          const decision = agent.makeDecision(symbol, historicalData, currentQuote);
          // If it's a Promise, return it, otherwise wrap it in a Promise
          return Promise.resolve(decision);
        });
      
      // Wait for all agent decisions
      const agentDecisions = await Promise.all(agentPromises);
      
      // Filter out any invalid decisions
      const validDecisions = agentDecisions.filter(decision => 
        decision && 
        decision.action && 
        typeof decision.confidence === 'number' && 
        decision.confidence >= 0 && 
        decision.confidence <= 1
      );
      
      if (validDecisions.length === 0) {
        this.logDecision(`  No valid agent decisions available for ${symbol}`);
        return {
          action: 'HOLD',
          confidence: 0.5,
          reason: 'No valid agent decisions available',
          agentDecisions: []
        };
      }
      
      // Log individual agent decisions
      validDecisions.forEach(decision => {
        this.logDecision(`  ${decision.agent}: ${decision.action} (confidence: ${(decision.confidence * 100).toFixed(1)}%) - ${decision.reason}`);
      });
      
      // Aggregate decisions with enhanced weighted scoring
      const aggregatedDecision = this.aggregateDecisions(validDecisions);
      
      // Apply risk management
      const riskAgent = this.agents.find(agent => agent instanceof RiskManagementAgent);
      const finalDecision = riskAgent.makeDecision(
        symbol, 
        historicalData, 
        currentQuote, 
        aggregatedDecision.action, 
        aggregatedDecision.confidence
      );
      
      // Add agent decisions to final decision for display
      finalDecision.agentDecisions = validDecisions;
      
      // Store decision in history
      const decisionRecord = {
        symbol,
        timestamp: new Date(),
        agentDecisions: validDecisions,
        aggregatedDecision,
        finalDecision
      };
      
      this.decisionHistory.push(decisionRecord);
      
      // Keep only last 100 decisions
      if (this.decisionHistory.length > 100) {
        this.decisionHistory.shift();
      }
      
      // Log the final decision
      this.logDecision(`  Final Decision: ${finalDecision.action} (confidence: ${(finalDecision.confidence * 100).toFixed(1)}%) - ${finalDecision.reason}`);
      this.logDecision(`  Consensus Level: ${(aggregatedDecision.consensus * 100).toFixed(1)}%`);
      this.logDecision('---');
      
      return finalDecision;
    } catch (error) {
      console.error('Error in MultiAgentSystem:', error);
      this.logDecision(`ERROR: ${error.message}`);
      
      return {
        action: 'HOLD',
        confidence: 0.1,
        reason: 'Error in multi-agent decision making',
        error: error.message,
        agentDecisions: []
      };
    }
  }

  aggregateDecisions(decisions) {
    if (decisions.length === 0) {
      return { action: 'HOLD', confidence: 0.5, reason: 'No agent decisions available' };
    }
    
    // Enhanced weighted decision aggregation with multiple factors
    let buyScore = 0;
    let sellScore = 0;
    let holdScore = 0;
    let totalWeight = 0;
    let totalConfidence = 0;
    let decisionCount = 0;
    
    // Track agent-specific metrics
    const agentMetrics = {};
    
    decisions.forEach(decision => {
      // Skip invalid decisions
      if (!decision || !decision.agent || !decision.action || 
          typeof decision.confidence !== 'number') {
        return;
      }
      
      // Get base weight for this agent type
      const baseWeight = this.agentWeights[decision.agent] || 1.0;
      
      // Adjust weight based on confidence (higher confidence = higher weight)
      const confidenceWeight = Math.pow(decision.confidence, 1.5); // Amplify confidence differences
      
      // Calculate final weight
      const weight = baseWeight * confidenceWeight;
      
      // Apply weighted scoring
      switch (decision.action) {
        case 'BUY':
          buyScore += weight;
          break;
        case 'SELL':
          sellScore += weight;
          break;
        case 'HOLD':
        default:
          holdScore += weight;
          break;
      }
      
      totalWeight += weight;
      totalConfidence += decision.confidence;
      decisionCount++;
      
      // Track metrics for this agent
      if (!agentMetrics[decision.agent]) {
        agentMetrics[decision.agent] = {
          count: 0,
          buy: 0,
          sell: 0,
          hold: 0,
          totalConfidence: 0
        };
      }
      
      agentMetrics[decision.agent].count++;
      agentMetrics[decision.agent].totalConfidence += decision.confidence;
      
      switch (decision.action) {
        case 'BUY':
          agentMetrics[decision.agent].buy++;
          break;
        case 'SELL':
          agentMetrics[decision.agent].sell++;
          break;
        case 'HOLD':
          agentMetrics[decision.agent].hold++;
          break;
      }
    });
    
    // Handle case where all weights are zero
    if (totalWeight <= 0) {
      return { 
        action: 'HOLD', 
        confidence: 0.5, 
        reason: 'Unable to calculate weighted scores',
        metrics: agentMetrics
      };
    }
    
    // Normalize scores
    buyScore = buyScore / totalWeight;
    sellScore = sellScore / totalWeight;
    holdScore = holdScore / totalWeight;
    
    // Calculate average confidence
    const avgConfidence = decisionCount > 0 ? totalConfidence / decisionCount : 0.5;
    
    // Determine final action based on highest score
    let action = 'HOLD';
    let confidence = holdScore;
    let reason = 'Weighted average of agent decisions';
    
    // Check for strong consensus
    const maxScore = Math.max(buyScore, sellScore, holdScore);
    const consensusLevel = totalWeight > 0 ? maxScore / (buyScore + sellScore + holdScore) : 0;
    
    if (buyScore > sellScore && buyScore > holdScore) {
      action = 'BUY';
      confidence = buyScore;
      if (consensusLevel > 0.7) {
        reason = 'Strong buy consensus among multiple agents';
      } else if (consensusLevel > 0.5) {
        reason = 'Moderate buy signal from agent ensemble';
      } else {
        reason = 'Mixed signals with slight buy bias';
      }
    } else if (sellScore > buyScore && sellScore > holdScore) {
      action = 'SELL';
      confidence = sellScore;
      if (consensusLevel > 0.7) {
        reason = 'Strong sell consensus among multiple agents';
      } else if (consensusLevel > 0.5) {
        reason = 'Moderate sell signal from agent ensemble';
      } else {
        reason = 'Mixed signals with slight sell bias';
      }
    } else {
      if (consensusLevel > 0.7) {
        reason = 'Strong hold consensus among multiple agents';
      } else {
        reason = 'Mixed signals with no clear direction';
      }
    }
    
    // Adjust confidence based on consensus level
    const consensusAdjustedConfidence = avgConfidence * (0.7 + consensusLevel * 0.3);
    
    // Further adjust based on the number of agents contributing
    const agentDiversityFactor = Math.min(1.0, decisions.length / this.agents.length * 1.5);
    const diversityAdjustedConfidence = consensusAdjustedConfidence * agentDiversityFactor;
    
    return {
      action,
      confidence: Math.min(0.95, diversityAdjustedConfidence), // Cap at 95%
      reason,
      consensus: consensusLevel,
      agentMetrics,
      scores: { buy: buyScore, sell: sellScore, hold: holdScore }
    };
  }

  getAgentPerformance() {
    return this.agents.map(agent => ({
      id: agent.id,
      name: agent.name,
      specialty: agent.specialty,
      performance: agent.performance,
      decisionCount: agent.decisions.length
    }));
  }
  
  // Log decisions to file
  logDecision(message) {
    const timestamp = new Date().toISOString();
    const logMessage = `${timestamp} - ${message}\n`;
    
    // Write to file
    try {
      fs.appendFileSync(this.logFile, logMessage);
    } catch (error) {
      console.error('Error writing to log file:', error);
    }
    
    // Also log to console
    console.log(message);
  }
}

module.exports = { MultiAgentSystem };