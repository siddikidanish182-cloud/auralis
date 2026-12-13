(function () {
  'use strict';
  var UPI = '7607340534@nyes';
  var NAME = 'Danish Siddiki';
  function $(id) { return document.getElementById(id); }
  function ready(fn) { if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn); }
  ready(function () {
    var box = $('upi-box');
    if (!box) return;
    document.querySelectorAll('[data-plan]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var plan = btn.dataset.plan, amt = Number(btn.dataset.amount);
        $('upi-plan').textContent = plan;
        $('upi-amt').textContent = '₹' + amt.toLocaleString('en-IN');
        var link = 'upi://pay?pa=' + UPI + '&pn=' + encodeURIComponent(NAME) + '&am=' + amt + '&cu=INR&tn=' + encodeURIComponent('Auralis ' + plan);
        try {
          var qr = qrcode(0, 'M');
          qr.addData(link);
          qr.make();
          $('upi-qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
        } catch (e) { $('upi-qr').textContent = 'QR unavailable'; }
        box.hidden = false;
        box.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });
    $('upi-copy').addEventListener('click', function () {
      var b = $('upi-copy');
      function done(t) { b.textContent = t; setTimeout(function () { b.textContent = 'Copy'; }, 1800); }
      try { navigator.clipboard.writeText(UPI).then(function () { done('Copied'); }, function () { done('Select & copy'); }); }
      catch (e) { done('Select & copy'); }
    });
  });
})();
