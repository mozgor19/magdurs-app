"""Disposable LAN demo. No production credentials or data."""
import ipaddress
import json
import os
import subprocess
from pathlib import Path

import server

PORT = 8766
ranges = [ipaddress.ip_network(r) for r in ('10.0.0.0/8','172.16.0.0/12','192.168.0.0/16')]
dev = json.loads(subprocess.check_output(['ip','-j','-4','route','show','default']))[0]['dev']
info = json.loads(subprocess.check_output(['ip','-j','-4','addr','show','dev',dev]))[0]['addr_info']
net = next((ipaddress.ip_interface(f"{i['local']}/{i['prefixlen']}") for i in info
            if i['prefixlen'] >= 24 and any(ipaddress.ip_address(i['local']) in r for r in ranges)),None)
if net is None:
    raise SystemExit('Özel IPv4 adresi ve /24 veya daha dar bir alt ağ gerekli.')
os.umask(0o077)
folder=Path(__file__).parent/'.lan-demo'
folder.mkdir(mode=0o700,exist_ok=True)
server.DB=str(folder/'demo.db')
if folder.is_symlink() or Path(server.DB).is_symlink():
    raise SystemExit('Deneme veritabanı için sembolik bağlantı kullanılamaz.')


class Demo(server.Handler):
    def parse_request(self):
        if not super().parse_request():
            return False
        if self.headers.get('Host')!=f'{net.ip}:{PORT}':
            self.send_error(403)
            return False
        return True

    def log_message(self,*args):
        pass


class Local(server.ThreadingHTTPServer):
    def verify_request(self,request,address):
        return ipaddress.ip_address(address[0]) in net.network


with Local((str(net.ip),PORT),Demo) as http:
    print(f'http://{net.ip}:{PORT}/ • Sadece deneme verisi',flush=True)
    http.serve_forever()

