const path = require('node:path');
const { createStaticServer } = require('./server/static-server.cjs');

function readPort(value = '4177') {
  const port = Number(value);
  if (!/^\d+$/.test(value) || port > 65535) {
    throw new Error('PORT must be an integer from 0 to 65535');
  }
  return port;
}

function reportStartupError(error) {
  console.error(`Unable to start static server: ${error.message}`);
  process.exitCode = 1;
}

if (require.main === module) {
  try {
    const port = readPort(process.env.PORT);
    const server = createStaticServer({ root: path.join(__dirname, 'dist') });
    server.once('error', reportStartupError);
    server.listen(port, '127.0.0.1', () => {
      const { address, port: boundPort } = server.address();
      console.log(`Local: http://${address}:${boundPort}`);
    });
  } catch (error) {
    reportStartupError(error);
  }
}
