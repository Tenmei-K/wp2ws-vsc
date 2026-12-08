function setupWebXR() {
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType("local-floor");

  renderer.xr.addEventListener("sessionstart", function () {
    console.log("VR session started.");
    playFuneralAudio();
  });
  renderer.xr.addEventListener("sessionend", function () {
    console.log("VR session ended.");
  });

  // display the XR Button
  document.body.appendChild(XRButton.createButton(renderer));
}