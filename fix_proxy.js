require('better-sqlite3')('C:/Users/zhangxuhui/.cc-switch/cc-switch.db').prepare("UPDATE proxy_config SET listen_port = 15721 WHERE app_type = 'claude'").run();
console.log('OK');
