// Test currency symbol function

// Extract the currency symbol function from the dashboard.ejs file
function getCurrencySymbol(currency) {
    const currencySymbols = {
        'USD': '$',
        'EUR': '€',
        'GBP': '£',
        'JPY': '¥',
        'IDR': 'Rp',
        'CNY': '¥',
        'INR': '₹',
        'KRW': '₩',
        'SGD': 'S$',
        'HKD': 'HK$',
        'CAD': 'C$',
        'AUD': 'A$',
        'CHF': 'CHF',
        'SEK': 'kr',
        'NOK': 'kr',
        'DKK': 'kr',
        'PLN': 'zł',
        'RUB': '₽',
        'TRY': '₺',
        'BRL': 'R$',
        'MXN': '$',
        'ARS': '$',
        'CLP': '$',
        'PEN': 'S/',
        'COP': '$',
        'UYU': '$U'
    };
    
    return currencySymbols[currency] || currency;
}

// Test various currencies
const testCurrencies = ['USD', 'IDR', 'EUR', 'GBP', 'JPY', 'INR', 'KRW', 'SGD', 'HKD', 'CAD', 'AUD'];

console.log('Testing Currency Symbol Function:');
console.log('================================');

testCurrencies.forEach(currency => {
    const symbol = getCurrencySymbol(currency);
    console.log(`${currency}: ${symbol}`);
});

console.log('\nTesting with unknown currency:');
console.log(`XYZ: ${getCurrencySymbol('XYZ')}`);