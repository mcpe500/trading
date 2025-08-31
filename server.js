const express = require('express');
const yahooFinance = require('yahoo-finance2').default;
const path = require('path');

// Import our trading components
const { MultiAgentSystem } = require('./agents/multiAgentSystem');
const { DataManager } = require('./utils/dataManager');

const app = express();
const port = 3000;

// Set EJS as the view engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Serve static files
app.use(express.static('public'));

// Initialize our trading system
const dataManager = new DataManager(yahooFinance);
const multiAgentSystem = new MultiAgentSystem();

// Routes
app.get('/', (req, res) => {
  res.render('index', { title: 'Multi-Agent Trading System' });
});

app.get('/api/stock/:symbol', async (req, res) => {
  try {
    const symbol = req.params.symbol.toUpperCase();
    const quote = await dataManager.getQuote(symbol);
    
    // Check if we got valid data
    if (quote.price === null && quote.name === symbol) {
      return res.status(404).json({ error: `Symbol ${symbol} not found in Yahoo Finance` });
    }
    
    res.json(quote);
  } catch (error) {
    console.error('Error fetching stock data:', error);
    if (error.message.includes('not found')) {
      res.status(404).json({ error: error.message });
    } else {
      res.status(500).json({ error: error.message || 'Failed to fetch stock data' });
    }
  }
});

app.get('/api/stock/:symbol/historical', async (req, res) => {
  try {
    const symbol = req.params.symbol.toUpperCase();
    const period = req.query.period || '1mo';
    
    // Validate period parameter
    const validPeriods = ['1d', '5d', '1mo', '3mo', '6mo', '1y', '2y', '5y', '10y', 'ytd', 'max'];
    if (!validPeriods.includes(period)) {
      return res.status(400).json({ error: `Invalid period: ${period}. Valid periods are: ${validPeriods.join(', ')}` });
    }
    
    const historicalData = await dataManager.getHistoricalData(symbol, period);
    
    // Check if we got valid data
    if (historicalData.length === 0) {
      return res.status(404).json({ error: `No historical data found for symbol ${symbol}` });
    }
    
    res.json(historicalData);
  } catch (error) {
    console.error('Error fetching historical data:', error);
    if (error.message.includes('not found')) {
      res.status(404).json({ error: error.message });
    } else {
      res.status(500).json({ error: error.message || 'Failed to fetch historical data' });
    }
  }
});

app.get('/api/trade-decision/:symbol', async (req, res) => {
  try {
    const symbol = req.params.symbol.toUpperCase();
    
    // Get historical data for decision making
    const histData = await dataManager.getHistoricalData(symbol, '1mo');
    
    // Check if we have sufficient historical data
    if (histData.length < 5) {
      return res.status(400).json({ 
        error: `Insufficient historical data for ${symbol}. Need at least 5 days, got ${histData.length}` 
      });
    }
    
    // Get current quote
    const quote = await dataManager.getQuote(symbol);
    
    // Check if we got valid quote data
    if (quote.price === null && quote.name === symbol) {
      return res.status(404).json({ error: `Symbol ${symbol} not found in Yahoo Finance` });
    }
    
    // Let our multi-agent system make a decision
    const decision = await multiAgentSystem.makeDecision(symbol, histData, quote);
    
    res.json({
      symbol,
      decision,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error making trade decision:', error);
    if (error.message.includes('not found')) {
      res.status(404).json({ error: error.message });
    } else if (error.message.includes('Insufficient')) {
      res.status(400).json({ error: error.message });
    } else {
      res.status(500).json({ error: error.message || 'Failed to make trade decision' });
    }
  }
});

app.get('/api/agent-performance', (req, res) => {
  try {
    const performance = multiAgentSystem.getAgentPerformance();
    res.json(performance);
  } catch (error) {
    console.error('Error fetching agent performance:', error);
    res.status(500).json({ error: 'Failed to fetch agent performance data' });
  }
});

app.get('/dashboard', (req, res) => {
  res.render('dashboard', { title: 'Trading Dashboard' });
});

app.listen(port, () => {
  console.log(`Multi-Agent Trading System is running on http://localhost:${port}`);
});