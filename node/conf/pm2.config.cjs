module.exports = {
    apps: [{
      autorestart: true,
      combine_logs: true,
      env: {
        NODE_ENV: 'production',
        PORT: 3000
      },
      log_file: './logs/out.log',
      max_memory_restart: '500M',
      name: 'website',
      script: 'node ./bin/serve.js'
    }]
  };