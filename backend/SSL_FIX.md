# SSL Handshake Timeout Fix

If you're experiencing SSL handshake timeouts when connecting to Qdrant:

## Quick Fix (Development Only)

Add this line to your `.env` file:

```
QDRANT_SSL_VERIFY=false
```

Then restart the backend server.

**⚠️ WARNING:** Disabling SSL verification reduces security. Only use this for development/testing, not in production!

## Production Solutions

For production, you should:

1. **Verify the Qdrant server's SSL certificate is valid**
   - Check if the certificate has expired
   - Verify the certificate matches the hostname

2. **Update CA certificates**
   ```bash
   pip install --upgrade certifi
   ```

3. **Check network/VPN requirements**
   - Verify if the Qdrant server requires VPN access
   - Check firewall rules allow SSL/TLS connections

4. **Use a valid SSL certificate**
   - Ensure the Qdrant server uses a properly signed certificate
   - Add the server's certificate to your trusted certificates if it's self-signed

## Current Issue

The error `_ssl.c:993: The handshake operation timed out` indicates:
- The SSL handshake is taking too long or failing
- Possible certificate verification issues
- Network/firewall blocking SSL connections
- Qdrant server SSL configuration problems

The backend is configured to handle this with timeout settings (30s for cloud deployments), but the SSL handshake itself is timing out before the connection can be established.

