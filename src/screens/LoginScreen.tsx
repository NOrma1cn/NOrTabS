import React, { useEffect, useRef, useState, useCallback } from 'react';
import { DeviceEventEmitter, View as RNView, Text } from 'react-native';
import { getString, setString, Keys } from '../config/storage';
import { WebView } from 'react-native-webview';
import { useNavigation, CommonActions } from '@react-navigation/native';
import qrcode from 'qrcode-generator';
import {
  generateQrLogin,
  pollQrLoginStatusWithUrl,
  checkLogin,
} from '../api/bilibili';

const loginHtml = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>Minimalist Login - Dark & Fade</title>
<style>
:root{--bg:#000;--text-main:#fff;--text-sub:#666;--ease-luxury:cubic-bezier(0.16,1,0.3,1)}*{margin:0;padding:0;box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}body{background-color:var(--bg);color:var(--text-main);height:100vh;width:100vw;overflow:hidden;display:flex;opacity:0;transition:opacity 1.5s ease;animation:page-in 1.5s var(--ease-luxury) forwards}@keyframes page-in{to{opacity:1}}.ambient-glow{position:absolute;top:50%;left:50%;width:120vh;height:120vh;background:radial-gradient(circle,rgba(255,255,255,0.03) 0%,transparent 60%);transform:translate(-50%,-50%);z-index:0;pointer-events:none;transition:opacity 1s ease}.split-section{flex:1;height:100%;position:relative;z-index:10;display:flex;flex-direction:column;justify-content:center;transition:all .8s var(--ease-luxury)}.left-visual{align-items:center;border-right:1px solid rgba(255,255,255,.05)}.right-info{align-items:flex-start;padding-left:8vw;padding-right:5vw}.qr-stage{position:relative;width:360px;height:360px;display:flex;align-items:center;justify-content:center}.qr-code{width:100%;height:100%;opacity:0;transform:scale(.95);transition:all 1s var(--ease-luxury);-webkit-box-reflect:below 0px linear-gradient(transparent,transparent 80%,rgba(255,255,255,0.1))}.qr-code.active{opacity:1;transform:scale(1)}.qr-code.blur{filter:blur(20px);opacity:.1;transform:scale(.9)}.scan-shimmer{position:absolute;top:0;left:0;width:100%;height:100%;background:linear-gradient(to bottom,transparent,rgba(255,255,255,.08),transparent);transform:translateY(-100%);transition:opacity .3s;pointer-events:none}.qr-code.active~.scan-shimmer{animation:shimmer-scan 3s cubic-bezier(.4,0,.2,1) infinite}@keyframes shimmer-scan{0%{transform:translateY(-120%)}100%{transform:translateY(120%)}}.loader-line{width:0%;height:1px;background:#fff;position:absolute;transition:width 1.5s var(--ease-luxury)}h1{font-size:80px;font-weight:300;letter-spacing:-2px;line-height:1.1;margin-bottom:24px;opacity:0;transform:translateY(20px);transition:opacity .5s,transform .5s;animation:text-in 1s var(--ease-luxury) .2s forwards}p.subtitle{font-size:16px;color:var(--text-sub);font-weight:400;max-width:300px;line-height:1.6;margin-bottom:40px;opacity:0;transform:translateY(20px);transition:opacity .5s,transform .5s;animation:text-in 1s var(--ease-luxury) .4s forwards}@keyframes text-in{to{opacity:1;transform:translateY(0)}}.user-confirm-area{position:absolute;top:50%;left:8vw;transform:translateY(-50%);display:none;flex-direction:column;align-items:flex-start;width:100%}.avatar{width:80px;height:80px;border-radius:50%;margin-bottom:30px;filter:grayscale(100%);transition:.5s}.user-confirm-area:hover .avatar{filter:grayscale(0%)}.user-name{font-size:40px;font-weight:400;margin-bottom:10px}.login-btn{margin-top:40px;background:transparent;color:rgba(255,255,255,.8);border:1px solid rgba(255,255,255,.2);padding:16px 48px;font-size:15px;font-weight:500;cursor:pointer;letter-spacing:.5px;transition:all .3s ease;opacity:0;transform:translateY(10px);animation:text-in 1s var(--ease-luxury) .2s forwards}.login-btn:hover{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.6);color:#fff}.login-btn:active{transform:scale(.98)}.refresh-trigger{position:absolute;color:#fff;font-size:14px;border-bottom:1px solid rgba(255,255,255,.3);padding-bottom:2px;cursor:pointer;opacity:0;pointer-events:none;transition:.3s;z-index:20}.refresh-trigger:hover{border-color:#fff}.refresh-trigger.show{opacity:1;pointer-events:auto}.debug-controls{position:fixed;bottom:30px;right:30px;display:flex;flex-direction:column;gap:10px;z-index:9999}.debug-btn{background:rgba(255,255,255,.1);color:rgba(255,255,255,.6);border:1px solid rgba(255,255,255,.2);padding:8px 16px;font-size:12px;cursor:pointer;text-align:right;transition:.2s;border-radius:4px;backdrop-filter:blur(4px)}.debug-btn:hover{background:rgba(255,255,255,.2);color:#fff;border-color:#fff}.fade-out-up{opacity:0!important;transform:translateY(-30px)!important;pointer-events:none}.fade-out-down{opacity:0!important;transform:translateY(30px)!important;pointer-events:none}
/* QR container */ #qr{width:100%;height:100%;} </style></head><body>
<script>
// qrcode.js 1.0.0 (minified, trimmed)
!function(o){function i(o){this.mode=s.MODE_8BIT_BYTE,this.data=o,this.parsedData=[];for(var i=0,l=this.data.length;i<l;i++){var h=[],n=this.data.charCodeAt(i);n>65536?(h[0]=240|(1835008&n)>>>18,h[1]=128|(258048&n)>>>12,h[2]=128|(4032&n)>>>6,h[3]=128|63&n):n>2048?(h[0]=224|(61440&n)>>>12,h[1]=128|(4032&n)>>>6,h[2]=128|63&n):n>128?(h[0]=192|(1984&n)>>>6,h[1]=128|63&n):h[0]=n,this.parsedData.push(h)}this.parsedData=Array.prototype.concat.apply([],this.parsedData),this.parsedData.length!=this.data.length&&(this.parsedData.unshift(191),this.parsedData.unshift(187),this.parsedData.unshift(239))}function l(o,i){this.typeNumber=o,this.errorCorrectLevel=i,this.modules=null,this.moduleCount=0,this.dataCache=null,this.dataList=[]}function h(o,i){if(void 0==o.length)throw new Error(o.length+"/"+i);for(var l=0;l<o.length&&0==o[l];)l++;this.num=o.length-l,this.buffer=new Array(this.num);for(var h=0;h<this.num;h++)this.buffer[h]=o[h+l]}function n(o,i){this.totalCount=o,this.dataCount=i}function e(){this.buffer=[],this.length=0}function t(){return"undefined"!=typeof navigator&&/android/i.test(navigator.userAgent)}i.prototype={getLength:function(o){return this.parsedData.length},write:function(o){for(var i=0,l=this.parsedData.length;i<l;i++)o.put(this.parsedData[i],8)}},l.prototype={addData:function(o){this.dataList.push(new i(o)),this.dataCache=null},isDark:function(o,i){if(o<0||this.moduleCount<=o||i<0||this.moduleCount<=i)throw new Error(o+","+i);return this.modules[o][i]},getModuleCount:function(){return this.moduleCount},make:function(){this.makeImpl(!1,this.getBestMaskPattern())},makeImpl:function(o,i){this.moduleCount=4*this.typeNumber+17,this.modules=new Array(this.moduleCount);for(var l=0;l<this.moduleCount;l++){this.modules[l]=new Array(this.moduleCount);for(var h=0;h<this.moduleCount;h++)this.modules[l][h]=null}this.setupPositionProbePattern(0,0),this.setupPositionProbePattern(this.moduleCount-7,0),this.setupPositionProbePattern(0,this.moduleCount-7),this.setupPositionAdjustPattern(),this.setupTimingPattern(),this.setupTypeInfo(o,i),this.typeNumber>=7&&this.setupTypeNumber(o),null==this.dataCache&&(this.dataCache=l.createData(this.typeNumber,this.errorCorrectLevel,this.dataList)),this.mapData(this.dataCache,i)},setupPositionProbePattern:function(o,i){for(var l=-1;l<=7;l++)if(!(o+l<=-1||this.moduleCount<=o+l))for(var h=-1;h<=7;h++)i+h<=-1||this.moduleCount<=i+h||(this.modules[o+l][i+h]=l>=0&&l<=6&&(0==h||6==h)||h>=0&&h<=6&&(0==l||6==l)||l>=2&&l<=4&&h>=2&&h<=4)},getBestMaskPattern:function(){for(var o=0,i=0,l=0;l<8;l++){this.makeImpl(!0,l);var h=s.getLostPoint(this);(0==l||h<o)&&(o=h,i=l)}return i},createMovieClip:function(o,i,l){var h=o.createEmptyMovieClip(i,l);this.make();for(var n=0;n<this.modules.length;n++)for(var e=1*n,t=0;t<this.modules[n].length;t++){var r=1*t;this.modules[n][t]&&(h.beginFill(0,100),h.moveTo(r,e),h.lineTo(r+1,e),h.lineTo(r+1,e+1),h.lineTo(r,e+1),h.endFill())}return h},setupTimingPattern:function(){for(var o=8;o<this.moduleCount-8;o++)null==this.modules[o][6]&&(this.modules[o][6]=o%2==0);for(var i=8;i<this.moduleCount-8;i++)null==this.modules[6][i]&&(this.modules[6][i]=i%2==0)},setupPositionAdjustPattern:function(){for(var o=s.getPatternPosition(this.typeNumber),i=0;i<o.length;i++)for(var l=0;l<o.length;l++){var h=o[i],n=o[l];if(null==this.modules[h][n])for(var e=-2;e<=2;e++)for(var t=-2;t<=2;t++)this.modules[h+e][n+t]=e>=-1&&e<=1&&t>=-1&&t<=1}},setupTypeNumber:function(o){for(var i=s.getBCHTypeNumber(this.typeNumber),l=0;l<18;l++){var h=!o&&1==(1&i>>l);this.modules[Math.floor(l/3)][l%3+this.moduleCount-8-3]=h}for(var n=0;n<18;n++){var e=!o&&1==(1&i>>n);this.modules[n%3+this.moduleCount-8-3][Math.floor(n/3)]=e}},setupTypeInfo:function(o,i){for(var l=s.getBCHTypeInfo(this.errorCorrectLevel<<3|i),h=0;h<15;h++){var n=!o&&1==(1&l>>h);h<6?this.modules[h][8]=n:h<8?this.modules[h+1][8]=n:this.modules[this.moduleCount-15+h][8]=n}for(var e=0;e<15;e++){var t=!o&&1==(1&l>>e);e<8?this.modules[8][this.moduleCount-e-1]=t:e<9?this.modules[8][15-e-1]=t:this.modules[8][15-e-1]=t}},mapData:function(o,i){for(var l=-1,h=this.moduleCount-1,n=7,e=0,t=this.moduleCount-1;t>0;t-=2)for(6==t&&t--;;){for(var r=0;r<2;r++)if(null==this.modules[t-r][h]){var d=!1;e<o.length&&(d=1==(1&o[e]>>>n)),s.getMask(i,t-r,h)&&(d=!d),this.modules[t-r][h]=d,n--,-1==n&&(e++,n=7)}if(h+=l,h<0||this.moduleCount<=h){h-=l,l=-l;break}}}},l.PAD0=236,l.PAD1=17,l.createData=function(o,i,l){var n=e(),r=s.getRSBlocks(o,i);for(var d=0;d<l.length;d++){var a=l[d];n.put(a.mode,4),n.put(a.getLength(),s.getLengthInBits(a.mode,o)),a.write(n)}var u=0;for(d=0;d<r.length;d++)u+=r[d].dataCount;if(n.getLengthInBits()>8*u)throw new Error("code length overflow. ("+n.getLengthInBits()+">"+8*u+")");for(n.getLengthInBits()+4<=8*u&&n.put(0,4);n.getLengthInBits()%8!=0;)n.putBit(!1);for(;!(n.getLengthInBits()>=8*u);){if(n.put(l.PAD0,8),n.getLengthInBits()>=8*u)break;n.put(l.PAD1,8)}return l.createBytes(n,r)},l.createBytes=function(o,i){for(var l=0,h=0,n=0;n<i.length;n++)l+=i[n].totalCount,h+=i[n].dataCount;for(var e=new Array(l),t=0,r=0;r<i.length;r++){for(var d=i[r].dataCount,a=new Array(d),u=0;u<a.length;u++)a[u]=255&o.buffer[u+t];t+=d;var c=s.getErrorCorrectPolynomial(i[r].totalCount-i[r].dataCount),f=new h(a,c.getLength()-1).mod(c);for(u=0;u<c.getLength()-1;u++)f.buffer[u]=0;for(u=0;u<a.length;u++)f.buffer[u]=a[u];for(var g=new h(f.buffer,c.getLength()-1).mod(c),m=g.getLength(),p=new Array(i[r].totalCount);u=0;u<p.length;u++)u<m?p[u]=g.buffer[u]:u<m+a.length?p[u]=0:u<m+a.length?void 0:p[u];i[r].dataCount=a.length,e[r]=p}for(u=0;u<e.length;u++)e[u]=e[u];return function(o,i){for(var l=0,h=0,n=0;n<o.length;n++)h+=o[n].length;for(var e=new Array(h),t=0,r=0;r<o.length;r++)for(var d=0;d<o[r].length;d++)e[t++]=o[r][d];return e}(e,i)},i.prototype={getLength:function(o){return this.parsedData.length},write:function(o){for(var i=0,l=this.parsedData.length;i<l;i++)o.put(this.parsedData[i],8)}},s={PATTERN_POSITION_TABLE:[[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50],[6,30,54],[6,32,58],[6,34,62],[6,26,46,66],[6,26,48,70],[6,26,50,74],[6,30,54,78],[6,30,56,82],[6,30,58,86],[6,34,62,90],[6,28,50,72,94],[6,26,50,74,98],[6,30,54,78,102],[6,28,54,80,106],[6,32,58,84,110],[6,30,58,86,114],[6,34,62,90,118],[6,26,50,74,98,122],[6,30,54,78,102,126],[6,26,52,78,104,130],[6,30,56,82,108,134],[6,34,60,86,112,138],[6,30,58,86,114,142],[6,34,62,90,118,146],[6,30,54,78,102,126,150],[6,24,50,76,102,128,154],[6,28,54,80,106,132,158],[6,32,58,84,110,136,162],[6,26,54,82,110,138,166],[6,30,58,86,114,142,170]],G15:1335,G18:7973,G15_MASK:21522,getBCHTypeInfo:function(o){for(var i=o<<10;s.getBCHDigit(i)-s.getBCHDigit(s.G15)>=0;)i^=s.G15<<s.getBCHDigit(i)-s.getBCHDigit(s.G15);return(o<<10|i)^s.G15_MASK},getBCHTypeNumber:function(o){for(var i=o<<12;s.getBCHDigit(i)-s.getBCHDigit(s.G18)>=0;)i^=s.G18<<s.getBCHDigit(i)-s.getBCHDigit(s.G18);return o<<12|i},getBCHDigit:function(o){for(var i=0;0!=o;)i++,o>>>=1;return i},getPatternPosition:function(o){return s.PATTERN_POSITION_TABLE[o-1]},getMask:function(o,i,l){switch(o){case 0:return(i+l)%2==0;case 1:return i%2==0;case 2:return l%3==0;case 3:return(i+l)%3==0;case 4:return(Math.floor(i/2)+Math.floor(l/3))%2==0;case 5:return i*l%2+i*l%3==0;case 6:return(i*l%2+i*l%3)%2==0;case 7:return(i*l%3+i+l)%2==0;default:throw new Error("bad maskPattern:"+o)}},getErrorCorrectPolynomial:function(o){for(var i=new h([1],0),l=0;l<o;l++)i=i.multiply(new h([1,g.gexp(l)],0));return i},getLengthInBits:function(o,i){if(i>=1&&i<10)switch(o){case s.MODE_NUMBER:return 10;case s.MODE_ALPHA_NUM:return 9;case s.MODE_8BIT_BYTE:return 8;case s.MODE_KANJI:return 8;default:throw new Error("mode:"+o)}else if(i<27)switch(o){case s.MODE_NUMBER:return 12;case s.MODE_ALPHA_NUM:return 11;case s.MODE_8BIT_BYTE:return 16;case s.MODE_KANJI:return 10;default:throw new Error("mode:"+o)}else{if(!(i<41))throw new Error("type:"+i);switch(o){case s.MODE_NUMBER:return 14;case s.MODE_ALPHA_NUM:return 13;case s.MODE_8BIT_BYTE:return 16;case s.MODE_KANJI:return 12;default:throw new Error("mode:"+o)}}},getLostPoint:function(o){for(var i=o.getModuleCount(),l=0,h=0;h<i;h++)for(var n=0;n<i;n++){for(var e=0,t=o.isDark(h,n),r=-1;r<=1;r++)if(!(h+r<0||i<=h+r))for(var d=-1;d<=1;d++)n+d<0||i<=n+d||0==r&&0==d||t==o.isDark(h+r,n+d)&&e++;e>5&&(l+=3+e-5)}for(h=0;h<i-1;h++)for(n=0;n<i-1;n++){var a=0;o.isDark(h,n)&&a++,o.isDark(h+1,n)&&a++,o.isDark(h,n+1)&&a++,o.isDark(h+1,n+1)&&a++;(0==a||4==a)&&(l+=3)}for(h=0;h<i;h++)for(n=0;n<i-6;n++)o.isDark(h,n)&&!o.isDark(h,n+1)&&o.isDark(h,n+2)&&o.isDark(h,n+3)&&o.isDark(h,n+4)&&!o.isDark(h,n+5)&&o.isDark(h,n+6)&&(l+=40);for(n=0;n<i;n++)for(h=0;h<i-6;h++)o.isDark(h,n)&&!o.isDark(h+1,n)&&o.isDark(h+2,n)&&o.isDark(h+3,n)&&o.isDark(h+4,n)&&!o.isDark(h+5,n)&&o.isDark(h+6,n)&&(l+=40);var u=0;for(n=0;n<i;n++)for(h=0;h<i;h++)o.isDark(h,n)&&u++;var c=Math.abs(100*u/i/i-50)/5;l+=10*c;return l},MODE_NUMBER:1,MODE_ALPHA_NUM:2,MODE_8BIT_BYTE:4,MODE_KANJI:8};var g={glog:function(o){if(o<1)throw new Error("glog("+o+")");return g.LOG_TABLE[o]},gexp:function(o){for(;o<0;)o+=255;for(;o>=256;)o-=255;return g.EXP_TABLE[o]},EXP_TABLE:new Array(256),LOG_TABLE:new Array(256)};for(var m=0;m<8;m++)g.EXP_TABLE[m]=1<<m;for(m=8;m<256;m++)g.EXP_TABLE[m]=g.EXP_TABLE[m-4]^g.EXP_TABLE[m-5]^g.EXP_TABLE[m-6]^g.EXP_TABLE[m-8];for(m=0;m<255;m++)g.LOG_TABLE[g.EXP_TABLE[m]]=m}("undefined"!=typeof window?window:global); 
</script>
<div class="ambient-glow" id="ambient"></div>
<div class="split-section left-visual" id="left-panel"><div class="qr-stage"><div class="loader-line" id="loader"></div><div class="qr-code" id="qr"></div><div class="scan-shimmer" id="shimmer"></div><div class="refresh-trigger" id="refreshBtn">QR Code Expired. Click to Reload.</div></div></div>
<div class="split-section right-info" id="right-panel"><div id="text-intro"><h1>Log In<br/>To Continue.</h1><p class="subtitle">Please scan the code with your mobile device.<br/>Secure connection established.</p></div><div id="text-confirm" class="user-confirm-area"><img src="https://i0.hdslb.com/bfs/face/member/noface.jpg" class="avatar"/><div class="user-name">Welcome, <strong>User</strong></div><p class="subtitle" style="margin-bottom:0;">Mobile authorization detected.</p><button class="login-btn" id="btnConfirm">Confirm Access</button></div></div>
<!-- debug controls removed -->
<script>
  (function() {
    var levels = ['log', 'warn', 'error'];
    levels.forEach(function(lv) {
      var raw = console[lv];
      console[lv] = function() {
        try {
          var msg = Array.prototype.slice.call(arguments).map(function(a){ try{return typeof a==='string'?a:JSON.stringify(a);}catch(_){return String(a);} }).join(' ');
          window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'log', level: lv, message: msg }));
        } catch(_) {}
        raw && raw.apply(console, arguments);
      };
    });
  })();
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
      try {
        if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'log', message: '[QR] set_qr url=' + url }));
        if (!qr) throw new Error('qr element missing');
        qr.innerHTML = '';
        try {
          new QRCode(qr, { text: url, width: 360, height: 360, correctLevel: QRCode.CorrectLevel.M });
          if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({type:'log', message:'[QR] local render success'}));
          window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({type:'qr_loaded', from:'local'}));
        } catch (genErr) {
          if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type:'log', message:'[QR] local render failed, fallback img: ' + genErr }));
          var img = document.createElement('img');
          img.style.width = '100%';
          img.style.height = '100%';
          img.src = 'https://api.qrserver.com/v1/create-qr-code/?size=400x400&color=000000&bgcolor=ffffff&data=' + encodeURIComponent(url);
          img.onload = function(){ if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({type:'log', message:'[QR] fallback loaded'})); window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({type:'qr_loaded', from:'fallback'})); };
          img.onerror = function(ev){ if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({type:'log', message:'[QR] img load failed ' + (ev?.message||'')}})); window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({type:'qr_error', message:'img load failed'})); };
          qr.appendChild(img);
        }
      } catch(err){ if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({type:'log', message:'[QR] exception ' + err})); window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({type:'qr_error', message:String(err)})); }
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
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <title>Bilibili Dark TV Login</title>
    <style>
        :root { --bili-pink:#FB7299; --bili-blue:#00AEEC; --bg-dark:#121212; --tv-body:#222222; --tv-screen:#1a1a1a; --text-main:#ffffff; --text-sub:#888888; --bounce:cubic-bezier(0.68,-0.6,0.32,1.6); }
        *{margin:0;padding:0;box-sizing:border-box;font-family:"PingFang SC","Microsoft YaHei",sans-serif;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
        html{height:100%;width:100%;overflow:hidden;position:fixed;top:0;left:0;right:0;bottom:0}
        body{background-color:var(--bg-dark);color:var(--text-main);height:100%;width:100%;overflow:hidden;display:flex;align-items:center;justify-content:center;position:fixed;top:0;left:0;right:0;bottom:0;touch-action:none}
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
        .info-panel{width:320px;height:220px;position:relative}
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
        /* 状态指示器样式 */
        .status-indicator{margin-top:20px;display:flex;align-items:center;gap:10px;padding:10px 16px;background:rgba(255,255,255,.05);border-radius:12px;border:1px solid rgba(255,255,255,.1);transition:all .4s var(--bounce);opacity:0;transform:translateY(10px)}
        .status-indicator.show{opacity:1;transform:translateY(0)}
        .status-dot{width:10px;height:10px;border-radius:50%;animation:pulse 1.5s infinite}
        .status-dot.waiting{background:var(--bili-blue);box-shadow:0 0 10px var(--bili-blue)}
        .status-dot.scanned{background:#52c41a;box-shadow:0 0 10px #52c41a;animation:none}
        .status-dot.expired{background:#ff4d4f;box-shadow:0 0 10px #ff4d4f;animation:none}
        .status-dot.confirming{background:#faad14;box-shadow:0 0 10px #faad14}
        @keyframes pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.6;transform:scale(.9)}}
        .status-text{font-size:13px;color:var(--text-sub)}
        .status-text.active{color:var(--text-main)}
        .countdown{margin-left:auto;font-size:12px;color:var(--text-sub);font-family:monospace}
        /* 扫码成功动画 */
        .scanned-overlay{position:absolute;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,.7);display:none;align-items:center;justify-content:center;z-index:25;border-radius:16px}
        .scanned-overlay.show{display:flex}
        .scanned-icon{font-size:48px;color:#52c41a;animation:scanned-bounce .6s var(--bounce)}
        @keyframes scanned-bounce{0%{transform:scale(0)}50%{transform:scale(1.2)}100%{transform:scale(1)}}
    </style>
</head>
<body>
    <div class="glow glow-1"></div>
    <div class="glow glow-2"></div>
    <div class="main-stage" id="stage">
        <div class="tv-container">
            <div class="tv-screen">
                <div class="loader-wrapper" id="loader"><i class="fa-solid fa-circle-notch fa-spin loader-icon"></i></div>
                <div class="qr-img" id="qr"></div>
                <div class="scan-line" id="scanLine"></div>
                <div class="refresh-btn" id="refreshBtn"><i class="fa-solid fa-rotate-right"></i></div>
                <div class="scanned-overlay" id="scannedOverlay"><i class="fa-solid fa-check-circle scanned-icon"></i></div>
            </div>
        </div>
        <div class="info-panel">
            <div class="welcome-msg" id="msg-welcome">
                <h1>扫码登录</h1>
                <p>请打开客户端 <i class="fa-solid fa-qrcode" style="color:var(--bili-blue)"></i> 扫一扫<br>安全连接已准备就绪</p>
                <div class="status-indicator" id="statusIndicator">
                    <div class="status-dot waiting" id="statusDot"></div>
                    <span class="status-text" id="statusText">等待扫码...</span>
                    <span class="countdown" id="countdown">3:00</span>
                </div>
            </div>
            <div class="user-card" id="msg-confirm">
                <div class="avatar-group">
                    <img src="https://i0.hdslb.com/bfs/face/member/noface.jpg" class="avatar" id="userAvatar">
                    <div>
                        <div class="username" id="userName">加载中...</div>
                        <div class="tag"><i class="fa-solid fa-check-circle"></i> 登录成功</div>
                    </div>
                </div>
                <p class="subtitle" style="color:#52c41a;font-size:14px;margin-top:10px;"><i class="fa-solid fa-spinner fa-spin"></i> 正在进入...</p>
            </div>
        </div>
    </div>
    <script>
      (function() {
        var levels = ['log','warn','error'];
        levels.forEach(function(lv){
          var raw = console[lv];
          console[lv] = function(){
            try {
              var msg = Array.prototype.slice.call(arguments).map(function(a){ try{return typeof a==='string'?a:JSON.stringify(a);}catch(_){return String(a);} }).join(' ');
              window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type:'log', level: lv, message: msg }));
            } catch(_) {}
            raw && raw.apply(console, arguments);
          };
        });
      })();
      const qr = document.getElementById('qr');
      const loader = document.getElementById('loader');
      const scanLine = document.getElementById('scanLine');
      const refreshBtn = document.getElementById('refreshBtn');
      const msgWelcome = document.getElementById('msg-welcome');
      const msgConfirm = document.getElementById('msg-confirm');
      const statusIndicator = document.getElementById('statusIndicator');
      const statusDot = document.getElementById('statusDot');
      const statusText = document.getElementById('statusText');
      const countdown = document.getElementById('countdown');
      const scannedOverlay = document.getElementById('scannedOverlay');
      const userAvatar = document.getElementById('userAvatar');
      const userName = document.getElementById('userName');

      let qrExpireTimer = null;
      let countdownTimer = null;
      let phase = 'idle'; // idle | active | reloading
      let remainingSeconds = 180;
      let currentStatus = 'waiting'; // waiting | scanned | expired | confirming
      let cachedUserInfo = null; // 缓存用户信息

      // 更新状态指示器
      function updateStatus(status, text) {
        currentStatus = status;
        if (statusDot) {
          statusDot.className = 'status-dot ' + status;
        }
        if (statusText) {
          statusText.textContent = text;
          statusText.className = status === 'waiting' ? 'status-text' : 'status-text active';
        }
      }

      // 更新倒计时显示
      function updateCountdown() {
        if (!countdown) return;
        const mins = Math.floor(remainingSeconds / 60);
        const secs = remainingSeconds % 60;
        countdown.textContent = mins + ':' + (secs < 10 ? '0' : '') + secs;

        // 最后30秒变色警告
        if (remainingSeconds <= 30) {
          countdown.style.color = '#ff4d4f';
        } else if (remainingSeconds <= 60) {
          countdown.style.color = '#faad14';
        } else {
          countdown.style.color = '';
        }
      }

      // 开始倒计时
      function startCountdown() {
        stopCountdown();
        remainingSeconds = 180;
        updateCountdown();
        countdownTimer = setInterval(() => {
          remainingSeconds--;
          updateCountdown();
          if (remainingSeconds <= 0) {
            stopCountdown();
            updateStatus('expired', '二维码已过期');
            if (window.ReactNativeWebView) {
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'timer_expired' }));
            }
            mockTimeout();
          }
        }, 1000);
      }

      // 停止倒计时
      function stopCountdown() {
        if (countdownTimer) {
          clearInterval(countdownTimer);
          countdownTimer = null;
        }
      }

      // 显示状态指示器
      function showStatusIndicator() {
        if (statusIndicator) {
          statusIndicator.classList.add('show');
        }
      }

      // 更新用户信息显示
      function updateUserInfo(uname, face) {
        if (userName && uname) {
          userName.textContent = uname;
        }
        if (userAvatar && face) {
          userAvatar.src = face;
        }
        cachedUserInfo = { uname, face };
      }

      function mockScan(){
        if(!qr) return;
        qr.classList.add('blur');
        if (scanLine) scanLine.style.display = 'none';
        if (scannedOverlay) scannedOverlay.classList.add('show');
        stopCountdown();
        if (countdown) countdown.style.display = 'none';
        updateStatus('scanned', '扫码成功，请在手机上确认');
      }

      function mockTimeout(){
        if(!qr || !qr.classList.contains('show')) return;
        qr.classList.add('blur');
        if (scanLine) scanLine.style.display = 'none';
        if (refreshBtn) { refreshBtn.style.display = 'flex'; refreshBtn.classList.add('show'); }
        stopCountdown();
        updateStatus('expired', '二维码已过期，点击刷新');
      }

      function clearExpireTimer(){
        if (qrExpireTimer){ try{ clearTimeout(qrExpireTimer); }catch(_){} qrExpireTimer=null; }
      }

      function reloadQR(){
        if (refreshBtn) refreshBtn.classList.remove('show');
        if (qr){ qr.classList.remove('blur'); qr.classList.remove('show'); }
        if (scannedOverlay) scannedOverlay.classList.remove('show');
        if (loader) loader.style.opacity = '1';
        clearExpireTimer();
        stopCountdown();
        phase = 'reloading';
        cachedUserInfo = null;
        if (refreshBtn) refreshBtn.style.display = 'none';
        if (countdown) { countdown.style.display = ''; countdown.style.color = ''; }
        updateStatus('waiting', '正在加载...');
      }

      function doLoginAnim(){
        // 显示用户信息卡片
        if (msgWelcome){
          msgWelcome.style.transition = '0.5s cubic-bezier(0.68, -0.6, 0.32, 1.6)';
          msgWelcome.style.transform = 'translateY(-50px) scale(0.8)';
          msgWelcome.style.opacity = '0';
          setTimeout(()=>{
            if (msgWelcome) msgWelcome.style.display='none';
            if (msgConfirm) msgConfirm.style.display='flex';
          }, 300);
        } else {
          if (msgConfirm) msgConfirm.style.display='flex';
        }
      }

      function rnLog(msg){
        try { window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'log', message: msg })); } catch(_) {}
      }

      // RN -> Web bridge
      window.addEventListener('message', (e) => {
        try { var data = JSON.parse(e.data || '{}'); } catch(_) { return; }
        if (data.type === 'set_qr_base64'){
          // 接收 React Native 生成的 base64 二维码图片
          var base64 = data.base64 || '';
          rnLog('[QR-TV] set_qr_base64 received, length=' + base64.length);
          if (refreshBtn) { refreshBtn.classList.remove('show'); refreshBtn.style.display = 'none'; }
          if (scannedOverlay) scannedOverlay.classList.remove('show');
          clearExpireTimer();
          stopCountdown();
          if (qr) {
            qr.classList.remove('blur');
            qr.classList.remove('show');
            qr.innerHTML = '';
            if (loader) loader.style.opacity = '1';

            var img = document.createElement('img');
            img.style.width = '100%';
            img.style.height = '100%';
            img.style.borderRadius = '8px';
            img.src = base64;
            img.onload = function(){
              if (loader) loader.style.opacity = '0';
              qr.classList.add('show');
              if (scanLine) scanLine.style.display = 'block';
              phase = 'active';
              showStatusIndicator();
              updateStatus('waiting', '等待扫码...');
              startCountdown();
              rnLog('[QR-TV] base64 QR loaded successfully');
              if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'qr_loaded', from: 'native' }));
            };
            img.onerror = function(){
              rnLog('[QR-TV] base64 img load failed');
              if (loader) loader.style.opacity = '0';
              if (refreshBtn) { refreshBtn.style.display = 'flex'; refreshBtn.classList.add('show'); }
              showStatusIndicator();
              updateStatus('expired', '加载失败，点击刷新');
              if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'qr_error', message: 'base64 img load failed' }));
            };
            qr.appendChild(img);
          }
          // 180s 过期兜底
          qrExpireTimer = setTimeout(()=>{
            try{ if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'timer_expired' })); }catch(_){ }
            mockTimeout();
          }, 180000);
        } else if (data.type === 'status'){
          if (data.value === 'not_scanned') {
            // 保持等待状态
            if (currentStatus !== 'scanned' && currentStatus !== 'confirming') {
              updateStatus('waiting', '等待扫码...');
            }
          } else if (data.value === 'expired') {
            if (phase === 'reloading') return;
            clearExpireTimer();
            stopCountdown();
            mockTimeout();
          } else if (data.value === 'scanned') {
            clearExpireTimer();
            mockScan();
          } else if (data.value === 'confirmed') {
            clearExpireTimer();
            stopCountdown();
            updateStatus('confirming', '登录成功！');
            // 应用已缓存的用户信息
            if (cachedUserInfo) {
              updateUserInfo(cachedUserInfo.uname, cachedUserInfo.face);
            }
            doLoginAnim();
          }
        } else if (data.type === 'user') {
          // 缓存用户信息
          var uname = data?.uname || '';
          var face = data?.face || '';
          updateUserInfo(uname, face);
        }
      });

      // Web -> RN bridge
      if (refreshBtn) refreshBtn.addEventListener('click', () => {
        if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'reload_qr' }));
        reloadQR();
      });
    </script>
</body>
</html>`;

// 标记 TV 模板已加载，避免未使用警告（当前未启用）
void darkTvLoginHtml;

export default function LoginScreen() {
  const navigation = useNavigation();
  const webRef = useRef<WebView>(null);
  const [qrcodeKey, setQrcodeKey] = useState<string | null>(null);
  const pollingRef = useRef<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [qrUrlPreview, setQrUrlPreview] = useState<string | null>(null);
  const [webViewVisible, setWebViewVisible] = useState(false); // 控制 WebView 显示
  const webViewReady = useRef(false);
  const pendingQrBase64 = useRef<string | null>(null);

  // 生成 QR 码 base64 数据
  const generateQrBase64 = useCallback((text: string): string => {
    const qr = qrcode(0, 'M'); // 0 = auto type, M = medium error correction
    qr.addData(text);
    qr.make();
    return qr.createDataURL(10, 0); // cellSize=10, margin=0
  }, []);

  const parseCookieString = useCallback((raw: string | undefined): Record<string, string> => {
    if (!raw) return {};
    const map: Record<string, string> = {};
    raw.split(';').forEach((kv) => {
      const [k, ...rest] = kv.split('=');
      if (k && rest.length >= 1) {
        map[k.trim()] = rest.join('=');
      }
    });
    return map;
  }, []);

  const mergeAndSaveCookies = useCallback(async (incomingRaw: string) => {
    try {
      const existingRaw = getString(Keys.cookies);
      const existing = parseCookieString(existingRaw);
      const incoming = parseCookieString(incomingRaw);
      const merged: Record<string, string> = { ...existing, ...incoming };
      const out = Object.entries(merged)
        .filter(([, v]) => v !== undefined && v !== null && v !== '')
        .map(([k, v]) => `${k}=${v}`)
        .join('; ');
      setString(Keys.cookies, out);
      console.log('[Login] Saved merged cookie dump keys:', Object.keys(merged));
    } catch (e) {
      console.warn('[Login] mergeAndSaveCookies failed', e);
    }
  }, [parseCookieString]);

  const clearPolling = useCallback(() => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  }, []);

  const markLoggedIn = useCallback(() => {
    clearPolling();
    console.log('[Login] markLoggedIn called, navigating...');
    try { DeviceEventEmitter.emit('app/guestMode', { enabled: false }); } catch {}
    try { DeviceEventEmitter.emit('app/forceLoginState', { isLogin: true }); } catch {}
    try { DeviceEventEmitter.emit('app/loginHold', { enabled: false }); } catch {}
    // 关键：触发 AuthContext 刷新登录状态
    try { DeviceEventEmitter.emit('auth/refresh', {}); } catch {}
    // 使用 CommonActions.goBack 或 reset 导航
    setTimeout(() => {
      try {
        // 使用 dispatch 确保导航动作被执行
        navigation.dispatch(CommonActions.goBack());
        console.log('[Login] Dispatched goBack');
      } catch (e) {
        console.warn('[Login] goBack error', e);
        // 备用方案：重置导航栈到首页
        try {
          navigation.dispatch(
            CommonActions.reset({
              index: 0,
              routes: [{ name: 'Home' }],
            })
          );
          console.log('[Login] Dispatched reset to Home');
        } catch (e2) {
          console.warn('[Login] reset navigation error', e2);
        }
      }
    }, 100);
  }, [clearPolling, navigation]);

  const sendToWeb = useCallback((msg: any) => {
    if (!webRef.current || !webViewReady.current) {
      // 如果是设置二维码的消息，缓存起来
      if (msg.type === 'set_qr_base64') {
        pendingQrBase64.current = msg.base64;
      }
      return;
    }
    const payload = JSON.stringify(msg).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    webRef.current.injectJavaScript(`(function(){try{var evt=new MessageEvent('message',{data:'${payload}'});window.dispatchEvent(evt);}catch(e){}})();`);
  }, []);

  const requestCookieDump = useCallback(() => {
    if (!webRef.current || !webViewReady.current) return;
    webRef.current.injectJavaScript(`
      (function(){
        try {
          var ck = document.cookie || '';
          window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'cookie_dump', cookie: ck }));
        } catch(e) {}
      })();
      true;
    `);
  }, []);

  const startPolling = useCallback((token: string) => {
    clearPolling();
    let pollErrorCount = 0;
    const maxPollErrors = 5;

    pollingRef.current = setInterval(async () => {
      try {
        const { status, confirmUrl, cookies } = await pollQrLoginStatusWithUrl(token);
        pollErrorCount = 0; // 重置错误计数

        // 发送所有状态更新到 Web 端
        sendToWeb({ type: 'status', value: status });

        if (status === 'confirmed') {
          clearPolling();
          // 拉取 WebView 端完整 cookie（含 buvid_fp / bili_ticket 等浏览器侧指纹）
          requestCookieDump();

          // 保存从 API 返回的 Cookie
          if (cookies && (cookies.SESSDATA || cookies.bili_jct)) {
            const cookieParts: string[] = [];
            if (cookies.SESSDATA) cookieParts.push(`SESSDATA=${cookies.SESSDATA}`);
            if (cookies.bili_jct) cookieParts.push(`bili_jct=${cookies.bili_jct}`);
            if (cookies.DedeUserID) cookieParts.push(`DedeUserID=${cookies.DedeUserID}`);
            if (cookies.DedeUserID__ckMd5) cookieParts.push(`DedeUserID__ckMd5=${cookies.DedeUserID__ckMd5}`);
            if (cookies.refresh_token) cookieParts.push(`refresh_token=${cookies.refresh_token}`);
            const cookieString = cookieParts.join('; ');
            try {
              setString(Keys.cookies, cookieString);
              console.log('[Login] Saved cookies from API:', Object.keys(cookies).filter(k => cookies[k as keyof typeof cookies]));
            } catch (e) {
              console.warn('[Login] Failed to save cookies:', e);
            }
          }

          // 先获取用户信息
          let userInfo: { uname?: string; face?: string } | null = null;
          if (confirmUrl) {
            try { await fetch(confirmUrl, { credentials: 'include', headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Tablet) ExpoBilibiliPad/1.0', 'Referer': 'https://www.bilibili.com' } }); } catch {}
          }

          for (let i = 0; i < 5; i++) {
            try {
              const nav = await checkLogin();
              if (nav?.isLogin && nav?.uname) {
                userInfo = { uname: nav.uname, face: nav.face };
                break;
              }
            } catch {}
            await new Promise(r => setTimeout(r, 200));
          }

          // 发送用户信息
          if (userInfo) {
            sendToWeb({ type: 'user', uname: userInfo.uname, face: userInfo.face });
          }

          // 延迟后自动完成登录并关闭页面
          setTimeout(() => {
            markLoggedIn();
          }, 1800);
        } else if (status === 'expired') {
          clearPolling();
        }
      } catch (e) {
        pollErrorCount++;
        console.warn('[Login] poll error', pollErrorCount, e);
        if (pollErrorCount >= maxPollErrors) {
          clearPolling();
          sendToWeb({ type: 'status', value: 'expired' });
        }
      }
    }, 1500); // 轮询间隔改为 1.5 秒
  }, [clearPolling, sendToWeb, markLoggedIn]);

  const loadQr = useCallback(async () => {
    clearPolling();
    setError(null);
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000); // 10秒超时

      const webRes = await generateQrLogin(controller.signal);
      clearTimeout(timeout);

      const url = webRes.url;
      const key = webRes.qrcodeKey;

      setQrcodeKey(key || null);
      setQrUrlPreview(url);

      // 直接生成 QR 码 base64 并发送到 WebView
      const base64 = generateQrBase64(url);
      console.log('[Login] QR code generated, base64 length:', base64.length);

      if (webViewReady.current) {
        sendToWeb({ type: 'set_qr_base64', base64 });
      } else {
        pendingQrBase64.current = base64;
      }

      if (key) {
        startPolling(key);
      } else {
        throw new Error('二维码参数缺失');
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : '获取二维码失败';
      setError(msg);
      console.warn('[Login] loadQr error', e);
      // 通知 Web 端显示刷新按钮
      sendToWeb({ type: 'status', value: 'expired' });
    }
  }, [clearPolling, sendToWeb, startPolling, generateQrBase64]);

  // 仅首屏初始化二维码
  useEffect(() => {
    loadQr();
    return () => { clearPolling(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleWebViewLoad = useCallback(() => {
    webViewReady.current = true;
    setWebViewVisible(true); // 显示 WebView
    // 如果有待发送的 base64 二维码，立即发送
    if (pendingQrBase64.current) {
      sendToWeb({ type: 'set_qr_base64', base64: pendingQrBase64.current });
      pendingQrBase64.current = null;
    }
  }, [sendToWeb]);

  const handleMessage = useCallback(async (event: any) => {
    try {
      const data = JSON.parse(event?.nativeEvent?.data || '{}');
      if (data.type === 'reload_qr') {
        loadQr();
      } else if (data.type === 'timer_expired') {
        clearPolling();
      } else if (data.type === 'cookie_dump' && typeof data.cookie === 'string') {
        await mergeAndSaveCookies(data.cookie);
      } else if (data.type === 'qr_error') {
        const msg = typeof data.message === 'string' ? data.message : 'unknown';
        setError(`二维码加载失败: ${msg}`);
      } else if (data.type === 'qr_loaded') {
        setError(null);
      } else if (data.type === 'log') {
        console.log('[WebView]', data.level ? `[${data.level}]` : '', data.message);
      }
    } catch {}
  }, [loadQr, clearPolling, mergeAndSaveCookies]);

  return (
    <RNView style={{ flex: 1, backgroundColor: '#121212' }}>
      <WebView
        ref={webRef}
        originWhitelist={['*']}
        source={{ html: darkTvLoginHtml, baseUrl: 'https://www.bilibili.com' }}
        onMessage={handleMessage}
        onLoad={handleWebViewLoad}
        automaticallyAdjustContentInsets={false}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        setSupportMultipleWindows={false}
        style={{ flex: 1, backgroundColor: '#121212' }}
        containerStyle={{ backgroundColor: '#121212' }}
        androidLayerType="hardware"
        cacheEnabled={false}
        renderToHardwareTextureAndroid
        onError={(e) => {
          setError(e.nativeEvent?.description || 'WebView error');
        }}
      />
      {!webViewVisible && (
        <RNView
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: '#121212',
            elevation: 999,
          }}
          pointerEvents="none"
        />
      )}
      {error && (
        <RNView style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.4)' }} pointerEvents="none">
          <Text style={{ color: '#fff', marginTop: 12, paddingHorizontal: 20, textAlign: 'center' }}>
            {error}
          </Text>
          {qrUrlPreview && (
            <Text style={{ color: '#bbb', marginTop: 6, paddingHorizontal: 20, textAlign: 'center', fontSize: 11 }}>
              最近尝试的二维码URL: {qrUrlPreview.slice(0, 60)}...
            </Text>
          )}
        </RNView>
      )}
    </RNView>
  );
}
