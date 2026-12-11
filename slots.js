// Missing images: page/section slots show a labelled placeholder,
// card backgrounds quietly fall back to their gradient.
function watch(img, onMissing) {
  if (img.complete && img.naturalWidth === 0) onMissing();
  img.addEventListener('error', onMissing);
}

document.querySelectorAll('.slot img').forEach(function (img) {
  watch(img, function () {
    img.parentElement.classList.add('empty');
    img.parentElement.setAttribute('data-file', img.getAttribute('src'));
  });
});

document.querySelectorAll('.card-bg img').forEach(function (img) {
  watch(img, function () { img.parentElement.classList.add('none'); });
});
