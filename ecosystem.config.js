module.exports = {
  apps: [
    {
      name: 'jagmart-frontend',
      script: 'npm',
      args: 'run dev:web', // runs the dev frontend or equivalent
      cwd: './',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'development',
        PORT: 3000
      }
    },
    {
      name: 'jagmart-api',
      script: 'node',
      args: 'dist/main.js',
      cwd: './apps/api',
      instances: 'max',
      exec_mode: 'cluster',
      env: {
        NODE_ENV: 'production',
        PORT: 3001,
        RUN_WORKER: 'false',
        RUN_SCHEDULER: 'false'
      }
    },
    {
      name: 'jagmart-worker',
      script: 'node',
      args: 'dist/main.js',
      cwd: './apps/api',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        RUN_WORKER: 'true',
        RUN_SCHEDULER: 'false'
      }
    },
    {
      name: 'jagmart-scheduler',
      script: 'node',
      args: 'dist/main.js',
      cwd: './apps/api',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        RUN_WORKER: 'false',
        RUN_SCHEDULER: 'true'
      }
    }
  ]
};
export default {};
