/**
 * Unit tests for the DataManager
 * These tests verify that the data manager correctly fetches and processes
 * market data from the Yahoo Finance API.
 */

// Import the DataManager
const { DataManager } = require('../utils/dataManager');

// Create a test suite for the DataManager
describe('DataManager', () => {
  let dataManager;
  let mockYahooFinance;
  
  // Before each test, create a new instance of the data manager with mock API
  beforeEach(() => {
    // Create a mock Yahoo Finance API
    mockYahooFinance = {
      quote: jest.fn(),
      chart: jest.fn()
    };
    
    dataManager = new DataManager(mockYahooFinance);
  });
  
  // Test that the data manager initializes correctly
  test('should initialize with Yahoo Finance API', () => {
    expect(dataManager.yahooFinance).toBe(mockYahooFinance);
  });
  
  // Test quote fetching with valid data
  test('should fetch and process quote data correctly', async () => {
    // Mock the Yahoo Finance API response
    const mockQuoteResponse = {
      symbol: 'AAPL',
      longName: 'Apple Inc.',
      regularMarketPrice: 150.00,
      regularMarketPreviousClose: 149.50,
      regularMarketOpen: 149.75,
      regularMarketDayHigh: 151.00,
      regularMarketDayLow: 149.25,
      regularMarketVolume: 1000000,
      marketCap: 2500000000000,
      currency: 'USD'
    };
    
    mockYahooFinance.quote.mockResolvedValue(mockQuoteResponse);
    
    // Fetch quote
    const quote = await dataManager.getQuote('AAPL');
    
    // Verify the processed quote data
    expect(quote.symbol).toBe('AAPL');
    expect(quote.name).toBe('Apple Inc.');
    expect(quote.price).toBe(150.00);
    expect(quote.previousClose).toBe(149.50);
    expect(quote.open).toBe(149.75);
    expect(quote.dayHigh).toBe(151.00);
    expect(quote.dayLow).toBe(149.25);
    expect(quote.volume).toBe(1000000);
    expect(quote.marketCap).toBe(2500000000000);
    expect(quote.currency).toBe('USD');
  });
  
  // Test quote fetching with minimal data
  test('should handle quote data with missing fields', async () => {
    // Mock the Yahoo Finance API response with minimal data
    const mockQuoteResponse = {
      symbol: 'TEST',
      shortName: 'Test Stock',
      regularMarketPrice: 100.00
      // Missing other fields
    };
    
    mockYahooFinance.quote.mockResolvedValue(mockQuoteResponse);
    
    // Fetch quote
    const quote = await dataManager.getQuote('TEST');
    
    // Verify the processed quote data
    expect(quote.symbol).toBe('TEST');
    expect(quote.name).toBe('Test Stock');
    expect(quote.price).toBe(100.00);
    // Missing fields should be null
    expect(quote.previousClose).toBeNull();
    expect(quote.open).toBeNull();
  });
  
  // Test quote fetching error handling
  test('should handle quote fetching errors gracefully', async () => {
    // Mock the Yahoo Finance API to throw an error
    mockYahooFinance.quote.mockRejectedValue(new Error('API Error'));
    
    // Try to fetch quote and expect it to throw
    await expect(dataManager.getQuote('TEST'))
      .rejects
      .toThrow('Failed to fetch data for symbol TEST: API Error');
  });
  
  // Test historical data fetching with valid data
  test('should fetch and process historical data correctly', async () => {
    // Mock the Yahoo Finance API response
    const mockChartResponse = {
      quotes: [
        {
          date: new Date('2023-01-01'),
          open: 100.00,
          high: 105.00,
          low: 99.00,
          close: 104.00,
          volume: 100000
        },
        {
          date: new Date('2023-01-02'),
          open: 104.00,
          high: 108.00,
          low: 103.00,
          close: 107.00,
          volume: 110000
        }
      ]
    };
    
    mockYahooFinance.chart.mockResolvedValue(mockChartResponse);
    
    // Fetch historical data
    const historicalData = await dataManager.getHistoricalData('TEST', '1mo');
    
    // Verify the processed historical data
    expect(Array.isArray(historicalData)).toBe(true);
    expect(historicalData.length).toBe(2);
    
    const firstDay = historicalData[0];
    expect(firstDay.date).toEqual(new Date('2023-01-01'));
    expect(firstDay.open).toBe(100.00);
    expect(firstDay.high).toBe(105.00);
    expect(firstDay.low).toBe(99.00);
    expect(firstDay.close).toBe(104.00);
    expect(firstDay.volume).toBe(100000);
  });
  
  // Test historical data fetching with invalid data
  test('should filter out invalid historical data points', async () => {
    // Mock the Yahoo Finance API response with some invalid data
    const mockChartResponse = {
      quotes: [
        {
          date: new Date('2023-01-01'),
          open: 100.00,
          high: 105.00,
          low: 99.00,
          close: 104.00,
          volume: 100000
        },
        {
          // Invalid data point with missing close price
          date: new Date('2023-01-02'),
          open: 104.00,
          high: 108.00,
          low: 103.00,
          close: null, // Invalid close price
          volume: 110000
        },
        {
          date: new Date('2023-01-03'),
          open: 107.00,
          high: 110.00,
          low: 106.00,
          close: 109.00,
          volume: 120000
        }
      ]
    };
    
    mockYahooFinance.chart.mockResolvedValue(mockChartResponse);
    
    // Fetch historical data
    const historicalData = await dataManager.getHistoricalData('TEST', '1mo');
    
    // Should filter out the invalid data point
    expect(historicalData.length).toBe(2);
    
    // First valid data point
    expect(historicalData[0].date).toEqual(new Date('2023-01-01'));
    expect(historicalData[0].close).toBe(104.00);
    
    // Second valid data point (should be the third in the original data)
    expect(historicalData[1].date).toEqual(new Date('2023-01-03'));
    expect(historicalData[1].close).toBe(109.00);
  });
  
  // Test historical data fetching error handling
  test('should handle historical data fetching errors gracefully', async () => {
    // Mock the Yahoo Finance API to throw an error
    mockYahooFinance.chart.mockRejectedValue(new Error('API Error'));
    
    // Try to fetch historical data and expect it to throw
    await expect(dataManager.getHistoricalData('TEST', '1mo'))
      .rejects
      .toThrow('Failed to fetch historical data for symbol TEST: API Error');
  });
  
  // Test multiple quotes fetching
  test('should fetch multiple quotes correctly', async () => {
    // Mock the Yahoo Finance API response for multiple quotes
    const mockQuotesResponse = [
      {
        symbol: 'AAPL',
        longName: 'Apple Inc.',
        regularMarketPrice: 150.00,
        regularMarketChange: 1.50,
        regularMarketChangePercent: 1.0
      },
      {
        symbol: 'GOOGL',
        longName: 'Alphabet Inc.',
        regularMarketPrice: 2500.00,
        regularMarketChange: -10.00,
        regularMarketChangePercent: -0.4
      }
    ];
    
    mockYahooFinance.quote.mockResolvedValue(mockQuotesResponse);
    
    // Fetch multiple quotes
    const quotes = await dataManager.getMultipleQuotes(['AAPL', 'GOOGL']);
    
    // Verify the processed quotes data
    expect(Array.isArray(quotes)).toBe(true);
    expect(quotes.length).toBe(2);
    
    const firstQuote = quotes[0];
    expect(firstQuote.symbol).toBe('AAPL');
    expect(firstQuote.name).toBe('Apple Inc.');
    expect(firstQuote.price).toBe(150.00);
    expect(firstQuote.change).toBe(1.50);
    expect(firstQuote.changePercent).toBe(1.0);
    
    const secondQuote = quotes[1];
    expect(secondQuote.symbol).toBe('GOOGL');
    expect(secondQuote.name).toBe('Alphabet Inc.');
    expect(secondQuote.price).toBe(2500.00);
    expect(secondQuote.change).toBe(-10.00);
    expect(secondQuote.changePercent).toBe(-0.4);
  });
  
  // Test date calculation utility
  test('should calculate correct dates for different periods', () => {
    // Test 1 day period
    const oneDayAgo = dataManager.getDateFromPeriod('1d');
    const now = new Date();
    const oneDayDiff = Math.abs(now.getTime() - oneDayAgo.getTime() - 24 * 60 * 60 * 1000);
    expect(oneDayDiff).toBeLessThan(1000); // Within 1 second
    
    // Test 1 month period
    const oneMonthAgo = dataManager.getDateFromPeriod('1mo');
    const oneMonthDiff = Math.abs(now.getTime() - oneMonthAgo.getTime() - 30 * 24 * 60 * 60 * 1000);
    expect(oneMonthDiff).toBeLessThan(1000); // Within 1 second
  });
});