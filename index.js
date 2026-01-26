const express = require('express');
const axios = require('axios');
const app = express();
app.use(express.json());

const NTFY_SERVER = 'http://host.docker.internal:80'; // Your ntfy server

// Dynamic topic from URL path: /webhook/<topic>
app.post('/webhook/:topic?', async (req, res) => {
  try {
    const alert = req.body;
    const topic = req.params.topic || 'whale-alerts'; // Default topic if not specified

    // Use ?. (optional chaining) to prevent crashes if nested data is missing
    const isHeavy = alert.wallet_activity?.is_heavy_actor || false;
    const value = alert.value || 0;
    const platform = alert.platform || 'Unknown';
    const action = alert.action || 'TRANSFER';

    // 1. Format priority
    let priority = 'default';
    if (isHeavy) {
      priority = 'urgent';
    } else if (value > 100000) {
      priority = 'high';
    }

    // 2. Determine tags
    const tags = [platform.toLowerCase()];
    if (action === 'BUY') tags.push('chart_with_upwards_trend');
    if (action === 'SELL') tags.push('chart_with_downwards_trend');
    if (isHeavy) tags.push('warning');

    // 3. Create title and message
    const title = `${alert.alert_type || 'Alert'} - ${platform}`;
    const message = `${action} ${alert.outcome || ''}
Market: ${alert.market_title || 'N/A'}
Value: $${value.toLocaleString()}
Price: ${alert.price ? (alert.price * 100).toFixed(1) : '0'}%
${isHeavy ? '\n⚠️ Heavy Actor: 5+ txns in 24h' : ''}`;

    // 4. Send to ntfy with dynamic topic
    await axios.post(`${NTFY_SERVER}/${topic}`, message, {
      headers: {
        'Title': title,
        'Priority': priority,
        'Tags': tags.join(','),
        'Actions': `view, Open Market, https://polymarket.com, clear=true`
      }
    });

    res.status(200).send(`Alert sent to ntfy/${topic}`);
  } catch (err) {
    console.error('Error processing webhook:', err.message);
    res.status(500).send('Internal Error');
  }
});

app.listen(3000, () => {
  console.log('ntfy dynamic bridge running on port 3000');
  console.log('Available endpoints:');
  console.log('  POST /webhook/whale-alerts  → ntfy/whale-alerts');
  console.log('  POST /webhook/sports-alerts → ntfy/sports-alerts');
  console.log('  POST /webhook/crypto-alerts → ntfy/crypto-alerts');
  console.log('  POST /webhook/<any-topic>   → ntfy/<any-topic>');
});
