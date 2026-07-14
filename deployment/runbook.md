# JAGMART — Ubuntu VPS Deployment Runbook

This guide covers setting up a new Hostinger Ubuntu VPS for hosting the JAGMART Hyperlocal Commerce Operating System.

---

## 1. System Package Installation

Update the package manager indices and install the core dependencies (Node.js LTS, PostgreSQL, Redis Server, Nginx, and Certbot):

```bash
# Update System Packages
sudo apt update && sudo apt upgrade -y

# Install Node.js LTS (v20+)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PostgreSQL, Redis, Nginx, Git, Certbot
sudo apt install -y postgresql postgresql-contrib redis-server nginx certbot python3-certbot-nginx git build-essential
```

---

## 2. Database Setup & Security Triggers

1. Log in to PostgreSQL and create the user and database:
   ```bash
   sudo -i -u postgres psql
   ```
   ```sql
   CREATE DATABASE jagmart;
   CREATE USER postgres WITH PASSWORD 'postgres';
   GRANT ALL PRIVILEGES ON DATABASE jagmart TO postgres;
   \q
   ```

2. Establish the **Append-Only Ledger Constraints** by running the trigger setup on the PostgreSQL database:
   ```sql
   -- Log in to jagmart database
   \c jagmart;

   -- Create trigger function to block updates and deletes on the InventoryLedger
   CREATE OR REPLACE FUNCTION prohibit_ledger_mutation()
   RETURNS TRIGGER AS $$
   BEGIN
     RAISE EXCEPTION 'Updates and deletes on InventoryLedger are strictly prohibited.';
   END;
   $$ LANGUAGE plpgsql;

   CREATE TRIGGER block_update_delete_ledger
   BEFORE UPDATE OR DELETE ON "InventoryLedger"
   FOR EACH ROW
   EXECUTE FUNCTION prohibit_ledger_mutation();
   ```

---

## 3. Redis Configurations

Redis is used by BullMQ for event queues. Ensure Redis runs as a systemd service:
```bash
# Edit redis conf to set supervised to systemd
sudo nano /etc/redis/redis.conf
# Find: supervised no
# Change to: supervised systemd

# Restart Redis
sudo systemctl restart redis-server
sudo systemctl enable redis-server
```

---

## 4. Code Checkout, Build, & Database Migrations

Clone the code repository and perform the initial monorepo build:
```bash
# Clone Repository
git clone <repository_url> /var/www/jagmart
cd /var/www/jagmart

# Install dependencies and compile workspaces
npm install
npm run build --workspaces

# Run Prisma schema migrations to database
npx prisma migrate deploy --schema=apps/api/prisma/schema.prisma
```

---

## 5. Nginx Reverse Proxy Setup

Set up Nginx to route traffic to the Next.js frontend (Port 3000) and NestJS backend (Port 3001):

```bash
# Copy the server configuration template
sudo cp deployment/nginx.conf /etc/nginx/sites-available/jagmart

# Enable the server block configuration
sudo ln -s /etc/nginx/sites-available/jagmart /etc/nginx/sites-enabled/

# Remove default server block configuration
sudo rm /etc/nginx/sites-enabled/default

# Test and reload Nginx
sudo nginx -t
sudo systemctl reload nginx
```

---

## 6. PM2 Process Autostart Setup

Configure PM2 to autostart on system boot and spin up the separate frontend, backend, BullMQ worker, and BullMQ scheduler processes:

```bash
# Install PM2 Globally
sudo npm install -g pm2

# Start all processes using the monorepo configuration
pm2 start ecosystem.config.js

# Generate and configure PM2 startup script
pm2 startup systemd
# (Run the output command provided by the PM2 terminal output)

# Save the running PM2 processes list for boot reloads
pm2 save
```

---

## 7. TLS/SSL Setup via Let's Encrypt (Certbot)

Secure the Nginx server block with an SSL/TLS certificate:
```bash
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
# Follow the interactive prompt to setup automated renewal.
```
