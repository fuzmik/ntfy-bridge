const express = require('express');
const axios = require('axios');
const app = express();
app.use(express.json());

const NTFY_TOPIC = 'whale-alerts';
const NTFY_SERVER = 'http://172.16.0.19:80';

app.post('/webhook/whale-alerts', async (req, res) => {
  try {
    const alert = req.body;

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

    // 4. Send to ntfy
    await axios.post(`${NTFY_SERVER}/${NTFY_TOPIC}`, message, {
      headers: {
        'Title': title,
        'Priority': priority,
        'Tags': tags.join(','),
        'Actions': `view, Open Market, https://polymarket.com, clear=true`
      }
    });

    res.status(200).send('Alert Processed');
  } catch (err) {
    console.error('Error processing webhook:', err.message);
    res.status(500).send('Internal Error');
  }
});

app.listen(3000, () => {
  console.log('ntfy bridge running on port 3000');
});
