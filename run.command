
# Full redeploy (FE build + nginx + backend restart)
sudo /opt/vhois-ai-demo-product/deploy/install-production.sh

# FE only
cd /opt/vhois-ai-demo-product/fe && npm run build
sudo rsync -a --delete dist/ /var/www/vhois-demo/