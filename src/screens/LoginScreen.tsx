import React, { useEffect, useRef, useState, useCallback } from 'react';
import { DeviceEventEmitter } from 'react-native';
import { WebView } from 'react-native-webview';
import { generateQrLogin, pollQrLoginStatusWithUrl, type QrLoginStatus, checkLogin } from '../api/bilibili';

const loginHtml = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>Minimalist Login - Dark & Fade</title>
<style>
:root{--bg:#000;--text-main:#fff;--text-sub:#666;--ease-luxury:cubic-bezier(0.16,1,0.3,1)}*{margin:0;padding:0;box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}body{background-color:var(--bg);color:var(--text-main);height:100vh;width:100vw;overflow:hidden;display:flex;opacity:0;transition:opacity 1.5s ease;animation:page-in 1.5s var(--ease-luxury) forwards}@keyframes page-in{to{opacity:1}}.ambient-glow{position:absolute;top:50%;left:50%;width:120vh;height:120vh;background:radial-gradient(circle,rgba(255,255,255,0.03) 0%,transparent 60%);transform:translate(-50%,-50%);z-index:0;pointer-events:none;transition:opacity 1s ease}.split-section{flex:1;height:100%;position:relative;z-index:10;display:flex;flex-direction:column;justify-content:center;transition:all .8s var(--ease-luxury)}.left-visual{align-items:center;border-right:1px solid rgba(255,255,255,.05)}.right-info{align-items:flex-start;padding-left:8vw;padding-right:5vw}.qr-stage{position:relative;width:360px;height:360px;display:flex;align-items:center;justify-content:center}.qr-code{width:100%;height:100%;opacity:0;transform:scale(.95);transition:all 1s var(--ease-luxury);-webkit-box-reflect:below 0px linear-gradient(transparent,transparent 80%,rgba(255,255,255,0.1))}.qr-code.active{opacity:1;transform:scale(1)}.qr-code.blur{filter:blur(20px);opacity:.1;transform:scale(.9)}.scan-shimmer{position:absolute;top:0;left:0;width:100%;height:100%;background:linear-gradient(to bottom,transparent,rgba(255,255,255,.08),transparent);transform:translateY(-100%);transition:opacity .3s;pointer-events:none}.qr-code.active~.scan-shimmer{animation:shimmer-scan 3s cubic-bezier(.4,0,.2,1) infinite}@keyframes shimmer-scan{0%{transform:translateY(-120%)}100%{transform:translateY(120%)}}.loader-line{width:0%;height:1px;background:#fff;position:absolute;transition:width 1.5s var(--ease-luxury)}h1{font-size:80px;font-weight:300;letter-spacing:-2px;line-height:1.1;margin-bottom:24px;opacity:0;transform:translateY(20px);transition:opacity .5s,transform .5s;animation:text-in 1s var(--ease-luxury) .2s forwards}p.subtitle{font-size:16px;color:var(--text-sub);font-weight:400;max-width:300px;line-height:1.6;margin-bottom:40px;opacity:0;transform:translateY(20px);transition:opacity .5s,transform .5s;animation:text-in 1s var(--ease-luxury) .4s forwards}@keyframes text-in{to{opacity:1;transform:translateY(0)}}.user-confirm-area{position:absolute;top:50%;left:8vw;transform:translateY(-50%);display:none;flex-direction:column;align-items:flex-start;width:100%}.avatar{width:80px;height:80px;border-radius:50%;margin-bottom:30px;filter:grayscale(100%);transition:.5s}.user-confirm-area:hover .avatar{filter:grayscale(0%)}.user-name{font-size:40px;font-weight:400;margin-bottom:10px}.login-btn{margin-top:40px;background:transparent;color:rgba(255,255,255,.8);border:1px solid rgba(255,255,255,.2);padding:16px 48px;font-size:15px;font-weight:500;cursor:pointer;letter-spacing:.5px;transition:all .3s ease;opacity:0;transform:translateY(10px);animation:text-in 1s var(--ease-luxury) .2s forwards}.login-btn:hover{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.6);color:#fff}.login-btn:active{transform:scale(.98)}.refresh-trigger{position:absolute;color:#fff;font-size:14px;border-bottom:1px solid rgba(255,255,255,.3);padding-bottom:2px;cursor:pointer;opacity:0;pointer-events:none;transition:.3s;z-index:20}.refresh-trigger:hover{border-color:#fff}.refresh-trigger.show{opacity:1;pointer-events:auto}.debug-controls{position:fixed;bottom:30px;right:30px;display:flex;flex-direction:column;gap:10px;z-index:9999}.debug-btn{background:rgba(255,255,255,.1);color:rgba(255,255,255,.6);border:1px solid rgba(255,255,255,.2);padding:8px 16px;font-size:12px;cursor:pointer;text-align:right;transition:.2s;border-radius:4px;backdrop-filter:blur(4px)}.debug-btn:hover{background:rgba(255,255,255,.2);color:#fff;border-color:#fff}.fade-out-up{opacity:0!important;transform:translateY(-30px)!important;pointer-events:none}.fade-out-down{opacity:0!important;transform:translateY(30px)!important;pointer-events:none}
</style></head><body>
<div class="ambient-glow" id="ambient"></div>
<div class="split-section left-visual" id="left-panel"><div class="qr-stage"><div class="loader-line" id="loader"></div><img class="qr-code" id="qr" /><div class="scan-shimmer" id="shimmer"></div><div class="refresh-trigger" id="refreshBtn">QR Code Expired. Click to Reload.</div></div></div>
<div class="split-section right-info" id="right-panel"><div id="text-intro"><h1>Log In<br/>To Continue.</h1><p class="subtitle">Please scan the code with your mobile device.<br/>Secure connection established.</p></div><div id="text-confirm" class="user-confirm-area"><img src="https://i0.hdslb.com/bfs/face/member/noface.jpg" class="avatar"/><div class="user-name">Welcome, <strong>User</strong></div><p class="subtitle" style="margin-bottom:0;">Mobile authorization detected.</p><button class="login-btn" id="btnConfirm">Confirm Access</button></div></div>
<!-- debug controls removed -->
<script>
  const qr = document.getElementById('qr');
  const loader = document.getElementById('loader');
  const shimmer = document.getElementById('shimmer');
  const refreshBtn = document.getElementById('refreshBtn');
  const intro = document.getElementById('text-intro');
  const confirmArea = document.getElementById('text-confirm');
  const leftPanel = document.getElementById('left-panel');
  const rightPanel = document.getElementById('right-panel');
  const ambient = document.getElementById('ambient');
  const btnConfirm = document.getElementById('btnConfirm');
  // debug buttons removed

  function mockScan(){ if(!qr.classList.contains('active')) return; qr.classList.add('blur'); shimmer.style.display='none'; intro.classList.add('fade-out-up'); setTimeout(()=>{ intro.style.display='none'; confirmArea.style.display='flex'; }, 500); }
  function mockTimeout(){ if(!qr.classList.contains('active')) return; qr.classList.add('blur'); shimmer.style.display='none'; refreshBtn.classList.add('show'); }
  function finishLogin(){ confirmArea.classList.add('fade-out-up'); setTimeout(()=>{ leftPanel.style.opacity='0'; leftPanel.style.transform='translateY(20px)'; rightPanel.style.opacity='0'; rightPanel.style.transform='translateY(20px)'; },200); setTimeout(()=>{ ambient.style.opacity='0'; },500); setTimeout(()=>{ document.body.style.opacity='0'; },1000); }
  function reloadQR(){ refreshBtn.classList.remove('show'); qr.classList.remove('blur'); qr.classList.remove('active'); loader.style.width='0%'; loader.style.opacity='1'; setTimeout(()=> loader.style.width='100%', 100); setTimeout(()=>{ loader.style.opacity='0'; qr.classList.add('active'); shimmer.style.display='block'; },1000); }

  window.addEventListener('load', ()=>{ setTimeout(()=> loader.style.width='100%',100); setTimeout(()=>{ loader.style.opacity='0'; qr.classList.add('active'); },1000); });

  // RN -> Web messages
  window.addEventListener('message', (e)=>{
    try{ var data = JSON.parse(e.data||'{}'); }catch(_){ return; }
    if(data.type==='set_qr'){
      var url = data.url || '';
      qr.src = 'https://api.qrserver.com/v1/create-qr-code/?size=400x400&color=000000&bgcolor=ffffff&data=' + encodeURIComponent(url);
      refreshBtn.classList.remove('show');
      qr.classList.remove('blur');
    } else if(data.type==='status'){
      if(data.value==='scanned'){ mockScan(); }
      else if(data.value==='expired'){ mockTimeout(); }
      else if(data.value==='confirmed'){ finishLogin(); }
    }
  });

  // Web -> RN
  refreshBtn.addEventListener('click', ()=>{
    window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({type:'reload_qr'}));
    reloadQR();
  });
  btnConfirm.addEventListener('click', ()=>{
    window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({type:'confirm_click'}));
  });
  // debug handlers removed
</script></body></html>`;

const darkTvLoginHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Bilibili Dark TV Login</title>
    <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" rel="stylesheet">
    <style>
        :root { --bili-pink:#FB7299; --bili-blue:#00AEEC; --bg-dark:#121212; --tv-body:#222222; --tv-screen:#1a1a1a; --text-main:#ffffff; --text-sub:#888888; --bounce:cubic-bezier(0.68,-0.6,0.32,1.6); }
        *{margin:0;padding:0;box-sizing:border-box;font-family:"PingFang SC","Microsoft YaHei",sans-serif}
        html,body{margin:0;padding:0}
        body{background-color:var(--bg-dark);color:var(--text-main);height:100vh;width:100vw;overflow:hidden;display:flex;align-items:center;justify-content:center;position:relative}
        .glow{position:absolute;border-radius:50%;filter:blur(80px);opacity:0.15;z-index:0;animation:breathe 8s infinite ease-in-out alternate}
        .glow-1{width:500px;height:500px;background:var(--bili-pink);top:-100px;left:-100px}
        .glow-2{width:400px;height:400px;background:var(--bili-blue);bottom:-50px;right:-50px;animation-delay:-2s}
        @keyframes breathe{from{opacity:.1;transform:scale(1)}to{opacity:.2;transform:scale(1.1)}}
        .main-stage{display:flex;align-items:center;gap:60px;z-index:10;transition:.5s}
        .tv-container{position:relative;width:300px;height:260px;background:var(--tv-body);border-radius:24px;box-shadow:0 0 0 1px rgba(255,255,255,.05),0 20px 40px rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;transform:scale(0);animation:pop-in .8s var(--bounce) .2s forwards}
        .tv-container::before,.tv-container::after{content:'';position:absolute;top:-25px;width:6px;height:40px;background:var(--tv-body);border-radius:10px;z-index:-1;transition:.3s var(--bounce)}
        .tv-container::before{left:70px;transform:rotate(-30deg)}
        .tv-container::after{right:70px;transform:rotate(30deg)}
        .tv-container:hover::before{transform:rotate(-45deg) translateY(-5px)}
        .tv-container:hover::after{transform:rotate(45deg) translateY(-5px)}
        .tv-screen{width:90%;height:85%;background:var(--tv-screen);border-radius:16px;position:relative;overflow:hidden;box-shadow:inset 0 0 20px rgba(0,0,0,.8);border:1px solid rgba(255,255,255,.05)}
        .loader-wrapper{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);display:flex;align-items:center;justify-content:center;z-index:5}
        .loader-icon{font-size:32px;color:var(--bili-blue);text-shadow:0 0 15px rgba(0,174,236,.5)}
        .qr-img{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%) scale(.5);width:170px;height:170px;opacity:0;transition:.6s var(--bounce);z-index:10;border-radius:8px;border:4px solid #fff}
        .qr-img.show{opacity:1;transform:translate(-50%,-50%) scale(1)}
        .qr-img.blur{filter:blur(10px);opacity:.2;transform:translate(-50%,-50%) scale(.9)}
        .scan-line{position:absolute;width:100%;height:2px;background:var(--bili-pink);box-shadow:0 0 15px var(--bili-pink);top:0;opacity:0;z-index:15;pointer-events:none}
        .qr-img.show ~ .scan-line{animation:scan 2.5s ease-in-out infinite;opacity:1}
        @keyframes scan{0%,100%{top:20px;opacity:0}10%{opacity:1}90%{opacity:1}50%{top:200px}}
        .refresh-btn{position:absolute;top:50%;left:50%;margin-top:-25px;margin-left:-25px;width:50px;height:50px;background:var(--bili-pink);border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;font-size:20px;cursor:pointer;box-shadow:0 0 20px rgba(251,114,153,.4);transform:scale(0) rotate(-180deg);transition:.5s var(--bounce);z-index:20}
        .refresh-btn:hover{transform:scale(1.1) rotate(0deg) !important;background:#ff8eaf}
        .refresh-btn.show{transform:scale(1) rotate(0deg)}
        .info-panel{width:320px;height:180px;position:relative}
        .welcome-msg{position:absolute;top:30px;left:0;opacity:0;animation:fade-slide-in .8s ease-out .5s forwards}
        .welcome-msg h1{font-size:32px;color:#fff;margin-bottom:12px;letter-spacing:1px}
        .welcome-msg p{color:var(--text-sub);font-size:14px;line-height:1.6}
        @keyframes pop-in{0%{transform:scale(0)}100%{transform:scale(1)}}
        @keyframes fade-slide-in{to{opacity:1;transform:translateX(0)}}
        .user-card{display:none;flex-direction:column;align-items:flex-start;animation:pop-up .6s var(--bounce)}
        @keyframes pop-up{0%{opacity:0;transform:translateY(40px) scale(.9)}100%{opacity:1;transform:translateY(0) scale(1)}}
        .avatar-group{display:flex;align-items:center;gap:16px;margin-bottom:24px}
        .avatar{width:72px;height:72px;border-radius:50%;border:2px solid #333;box-shadow:0 0 20px rgba(0,0,0,.5);object-fit:cover}
        .username{font-size:24px;font-weight:bold;color:#fff}
        .tag{background:rgba(251,114,153,.2);color:var(--bili-pink);border:1px solid rgba(251,114,153,.3);padding:2px 8px;border-radius:4px;font-size:12px;font-weight:bold;margin-top:6px;display:inline-block}
        .btn-confirm{background:linear-gradient(90deg,#FB7299,#00AEEC);border:none;padding:14px 48px;border-radius:30px;color:#fff;font-size:16px;font-weight:bold;cursor:pointer;box-shadow:0 4px 20px rgba(0,174,236,.3);transition:.3s var(--bounce);display:flex;align-items:center;gap:10px}
        .btn-confirm:hover{transform:translateY(-4px) scale(1.05);box-shadow:0 8px 30px rgba(0,174,236,.5)}
        .btn-confirm:active{transform:scale(.95)}
        body.turn-off .main-stage{animation:turn-off .7s cubic-bezier(.23,1,.32,1) forwards}
        body.turn-off .glow{opacity:0;transition:.5s}
        @keyframes turn-off{0%{transform:scale(1,1);filter:brightness(1)}40%{transform:scale(1,.005);filter:brightness(2)}100%{transform:scale(0,0);filter:brightness(0)}}
    </style>
</head>
<body>
    <div class="glow glow-1"></div>
    <div class="glow glow-2"></div>
    <div class="main-stage" id="stage">
        <div class="tv-container">
            <div class="tv-screen">
                <div class="loader-wrapper" id="loader"><i class="fa-solid fa-circle-notch fa-spin loader-icon"></i></div>
                <img class="qr-img" id="qr">
                <div class="scan-line" id="scanLine"></div>
                <div class="refresh-btn" id="refreshBtn"><i class="fa-solid fa-rotate-right"></i></div>
            </div>
        </div>
        <div class="info-panel">
            <div class="welcome-msg" id="msg-welcome">
                <h1>扫码登录</h1>
                <p>请打开客户端 <i class="fa-solid fa-qrcode" style="color:var(--bili-blue)"></i> 扫一扫<br>安全连接已准备就绪</p>
            </div>
            <div class="user-card" id="msg-confirm">
                <div class="avatar-group">
                    <img src="https://i0.hdslb.com/bfs/face/member/noface.jpg" class="avatar">
                    <div>
                        <div class="username">bili_user</div>
                        <div class="tag">Lv.6 硬核会员</div>
                    </div>
                </div>
                <button class="btn-confirm" id="btnConfirm">确认登录 <i class="fa-solid fa-chevron-right" style="font-size:12px"></i></button>
            </div>
        </div>
    </div>
    <script>
      const qr = document.getElementById('qr');
      const loader = document.getElementById('loader');
      const scanLine = document.getElementById('scanLine');
      const refreshBtn = document.getElementById('refreshBtn');
      const msgWelcome = document.getElementById('msg-welcome');
      const msgConfirm = document.getElementById('msg-confirm');
      const btnConfirm = document.getElementById('btnConfirm');
      let qrExpireTimer = null;
      let imgFallbackTimer = null;
      let imgToken = 0; // increase on each set_qr to ignore stale image events
      let phase = 'idle'; // idle | active | reloading

      // 页面加载后保持 loader，等待 RN 设置二维码后再显示

      function mockScan(){
        if(!qr) return;
        qr.classList.add('blur');
        if (scanLine) scanLine.style.display = 'none';
        // 扫码成功仅提示已扫码，不弹出二次确认卡片（等待手机端确认后再显示）
      }

      function mockTimeout(){
        if(!qr || !qr.classList.contains('show')) return;
        qr.classList.add('blur');
        if (scanLine) scanLine.style.display = 'none';
        if (refreshBtn) { refreshBtn.style.display = 'flex'; refreshBtn.classList.add('show'); }
      }

      function clearExpireTimer(){
        if (qrExpireTimer){ try{ clearTimeout(qrExpireTimer); }catch(_){} qrExpireTimer=null; }
      }

      function reloadQR(){
        if (refreshBtn) refreshBtn.classList.remove('show');
        if (qr){ qr.classList.remove('blur'); qr.classList.remove('show'); }
        if (loader) loader.style.opacity = '1';
        clearExpireTimer();
        phase = 'reloading';
        if (imgFallbackTimer){ try{ clearTimeout(imgFallbackTimer);}catch(_){ } imgFallbackTimer=null; }
        if (refreshBtn) refreshBtn.style.display = 'none';
        // 等待 RN 重新发送 set_qr 后再隐藏 loader/展示二维码
      }

      function doLogin(){
        if (msgConfirm){ msgConfirm.style.opacity='0'; msgConfirm.style.transform='scale(0.8)'; msgConfirm.style.transition='0.3s'; }
        setTimeout(()=>{ document.body.classList.add('turn-off'); }, 300);
        // 在动画结束后通知 RN 可以退出登录页
        try { setTimeout(()=>{ if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'anim_done' })); }, 900); } catch(_){ }
      }

      // RN -> Web bridge
      window.addEventListener('message', (e) => {
        try { var data = JSON.parse(e.data || '{}'); } catch(_) { return; }
        if (data.type === 'set_qr'){
          var url = data.url || '';
          var imgUrl = 'https://api.qrserver.com/v1/create-qr-code/?size=300x300&color=000000&bgcolor=ffffff&data=' + encodeURIComponent(url);
          if (refreshBtn) { refreshBtn.classList.remove('show'); refreshBtn.style.display = 'none'; }
          clearExpireTimer();
          // 等图片真正加载成功后再展示二维码，避免空白
          if (qr) {
            try { qr.onload = null; qr.onerror = null; } catch(_){ }
            if (loader) loader.style.opacity = '1';
            qr.classList.remove('blur');
            qr.classList.remove('show');
            var imgLoaded = false;
            var myToken = ++imgToken;
            if (imgFallbackTimer){ try{ clearTimeout(imgFallbackTimer);}catch(_){ } imgFallbackTimer=null; }
            qr.onload = function(){
              if (myToken !== imgToken) return; // stale event
              imgLoaded = true;
              if (loader) loader.style.opacity = '0';
              qr.classList.add('show');
              if (scanLine) scanLine.style.display = 'block';
              phase = 'active';
              if (imgFallbackTimer){ try{ clearTimeout(imgFallbackTimer);}catch(_){ } imgFallbackTimer=null; }
            };
            qr.onerror = function(){
              if (myToken !== imgToken) return; // stale event
              if (loader) loader.style.opacity = '0';
              if (refreshBtn) { refreshBtn.style.display = 'flex'; refreshBtn.classList.add('show'); }
              if (imgFallbackTimer){ try{ clearTimeout(imgFallbackTimer);}catch(_){ } imgFallbackTimer=null; }
            };
            // 若 5s 内仍未触发 onload，则提示刷新
            imgFallbackTimer = setTimeout(function(){ 
              if (myToken !== imgToken) return; // stale timer
              if (!imgLoaded) { if (loader) loader.style.opacity='0'; if (refreshBtn) { refreshBtn.style.display = 'flex'; refreshBtn.classList.add('show'); } }
            }, 5000);
            qr.src = imgUrl;
          }
          // 180s 过期兜底
          qrExpireTimer = setTimeout(()=>{
            try{ if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'timer_expired' })); }catch(_){ }
            mockTimeout();
          }, 180000);
        } else if (data.type === 'status'){
          // reloading 阶段：只忽略 expired，允许 scanned/confirmed 给出反馈
          if (data.value === 'expired') {
            if (phase === 'reloading') return;
            clearExpireTimer(); mockTimeout();
          } else if (data.value === 'scanned') { clearExpireTimer(); mockScan(); }
          else if (data.value === 'confirmed') {
            clearExpireTimer();
            // 手机确认后，TV 端显示二次确认卡片，等待用户点击确认再退场
            if (msgWelcome){
              msgWelcome.style.transition = '0.5s cubic-bezier(0.68, -0.6, 0.32, 1.6)';
              msgWelcome.style.transform = 'translateY(-50px) scale(0.8)';
              msgWelcome.style.opacity = '0';
              setTimeout(()=>{ if (msgWelcome) msgWelcome.style.display='none'; if (msgConfirm) msgConfirm.style.display='flex'; }, 300);
            } else {
              if (msgConfirm) msgConfirm.style.display='flex';
            }
            // 通知 RN 进入 loginHold，避免直接路由
            try { if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'tv_confirm_needed' })); } catch(_){ }
          }
        } else if (data.type === 'user') {
          try {
            var name = data?.uname || '';
            var face = data?.face || '';
            var avatarEl = document.querySelector('.user-card .avatar');
            var usernameEl = document.querySelector('.user-card .username');
            if (avatarEl && face) avatarEl.setAttribute('src', face);
            if (usernameEl && name) usernameEl.textContent = name;
          } catch(_){ }
        }
      });

      // Web -> RN bridge
      if (refreshBtn) refreshBtn.addEventListener('click', () => {
        if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'reload_qr' }));
        reloadQR();
      });
      if (btnConfirm) btnConfirm.addEventListener('click', () => {
        if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'confirm_click' }));
        // TV 端立即播放登录动画，等待 RN 校验登录后切页
        doLogin();
      });
    </script>
</body>
</html>`;

export default function LoginScreen() {
  const webRef = useRef<WebView>(null);
  const [qrcodeKey, setQrcodeKey] = useState<string | null>(null);
  const pollingRef = useRef<any>(null);

  const clearPolling = useCallback(() => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  }, []);

  const sendToWeb = useCallback((msg: any) => {
    if (!webRef.current) return;
    const payload = JSON.stringify(msg).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    webRef.current.injectJavaScript(`(function(){try{var evt=new MessageEvent('message',{data:'${payload}'});window.dispatchEvent(evt);}catch(e){}})();`);
  }, []);

  const startPolling = useCallback((key: string) => {
    clearPolling();
    pollingRef.current = setInterval(async () => {
      try {
        const { status, confirmUrl } = await pollQrLoginStatusWithUrl(key);
        if (status === 'scanned') sendToWeb({ type: 'status', value: 'scanned' });
        if (status === 'expired') sendToWeb({ type: 'status', value: 'expired' });
        if (status === 'confirmed') {
          // 通知 Web 进入二次确认阶段
          sendToWeb({ type: 'status', value: 'confirmed' });
          // 拉取真实用户信息并回填 UI（多次探测，直至拿到）
          try {
            let tries = 0;
            const pushUser = async () => {
              try {
                if (confirmUrl) {
                  try { await fetch(confirmUrl, { credentials: 'include', headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Tablet) ExpoBilibiliPad/1.0', 'Referer': 'https://www.bilibili.com' } }); } catch {}
                }
                const nav = await checkLogin();
                if (nav?.isLogin) {
                  sendToWeb({ type: 'user', uname: nav?.uname, face: nav?.face });
                  return;
                }
              } catch {}
              tries++;
              if (tries < 15) setTimeout(pushUser, 300);
            };
            pushUser();
          } catch {}
        }
        if (status === 'expired' || status === 'confirmed') {
          clearPolling();
        }
      } catch (e) {
        clearPolling();
      }
    }, 1000);
  }, [clearPolling, sendToWeb]);

  const loadQr = useCallback(async () => {
    clearPolling();
    try {
      const { url, qrcodeKey: key } = await generateQrLogin();
      setQrcodeKey(key);
      sendToWeb({ type: 'set_qr', url });
      startPolling(key);
    } catch (e) {
      // ignore
    }
  }, [clearPolling, sendToWeb, startPolling]);

  useEffect(() => {
    // 初始加载二维码
    const t = setTimeout(() => loadQr(), 200);
    return () => { clearTimeout(t); clearPolling(); };
  }, [loadQr, clearPolling]);

  const handleMessage = useCallback((event: any) => {
    try {
      const data = JSON.parse(event?.nativeEvent?.data || '{}');
      if (data.type === 'reload_qr') {
        loadQr();
      } else if (data.type === 'timer_expired') {
        clearPolling();
      } else if (data.type === 'tv_confirm_needed') {
        try { DeviceEventEmitter.emit('app/loginHold', { enabled: true }); } catch {}
      } else if (data.type === 'anim_done') {
        // Web 动画结束后再检测登录并切页
        let tries = 0;
        const probe = async () => {
          try {
            const nav = await checkLogin();
            if (nav?.isLogin) {
              try { DeviceEventEmitter.emit('app/guestMode', { enabled: false }); } catch {}
              try { DeviceEventEmitter.emit('app/forceLoginState', { isLogin: true }); } catch {}
              try { DeviceEventEmitter.emit('app/loginHold', { enabled: false }); } catch {}
              return;
            }
          } catch {}
          tries++;
          if (tries < 20) setTimeout(probe, 300);
        };
        probe();
      }
    } catch {}
  }, [loadQr, clearPolling]);

  return (
    <WebView
      ref={webRef}
      originWhitelist={["*"]}
      source={{ html: darkTvLoginHtml }}
      onMessage={handleMessage}
      automaticallyAdjustContentInsets={false}
      javaScriptEnabled
      domStorageEnabled
    />
  );
}
