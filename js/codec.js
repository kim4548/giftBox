// 선물 정보 <-> 주소의 # 뒤에 붙는 문자열. create.html과 선물 페이지가 함께 쓴다.
var GiftCodec = (function () {
  var FORMATS = ['CODE128', 'EAN13', 'EAN8', 'UPC', 'CODE39', 'ITF'];

  function encode(gift) {
    var json = JSON.stringify([1, FORMATS.indexOf(gift.format), gift.code, gift.product, gift.to, gift.message]);
    var bin = '';
    new TextEncoder().encode(json).forEach(function (b) { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  // 잘못된 값이면 null
  function decode(text) {
    try {
      var bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
      var bytes = Uint8Array.from(bin, function (c) { return c.charCodeAt(0); });
      var a = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
      if (!Array.isArray(a) || a[0] !== 1 || !FORMATS[a[1]] || !a[2]) return null;
      if (!a.slice(2, 6).every(function (v) { return typeof v === 'string'; }) || a.length !== 6) return null;
      return { format: FORMATS[a[1]], code: a[2], product: a[3], to: a[4], message: a[5] };
    } catch (e) {
      return null;
    }
  }

  // 바코드를 PNG data URL로 그린다. 번호가 종류와 맞지 않으면 예외가 난다.
  function drawBarcode(format, code) {
    var canvas = document.createElement('canvas');
    JsBarcode(canvas, code, {
      format: format, width: 4, height: 220, margin: 44,
      fontSize: 40, textMargin: 12, background: '#ffffff', lineColor: '#000000'
    });
    return canvas.toDataURL('image/png');
  }

  return { FORMATS: FORMATS, encode: encode, decode: decode, drawBarcode: drawBarcode };
})();
