self.FARAR_APP_VERSION = '1.19.2';

if (typeof document !== 'undefined') {
  const version = self.FARAR_APP_VERSION.replace(/\d/g, (digit) =>
    String.fromCharCode(digit.charCodeAt(0) + 0x6c0),
  );
  document.querySelectorAll('[data-app-version]').forEach((element) => {
    element.textContent = version;
  });
}
