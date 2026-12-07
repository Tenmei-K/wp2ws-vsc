let pane;

function setupGUI() {
  pane = new Pane();
  pane.addBinding(params, "fps", {
    label: "FPS", readonly: true, format: function (value) {
      return value.toFixed(1);
    }
  });
  pane.addBinding(params, "fps", {
    label: "FPS Graph",
    readonly: true,
    view: "graph",
    min: 0,
    max: 240,
  });
  pane.addBlade({ view: "separator" });
}

function updateGUI() {
  pane.refresh();
}