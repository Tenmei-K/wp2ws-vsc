function updateControls() {

    if (params.camModel == true) {

        params.camInside = false;
        params.camOutside = false;

        // camera
        // camera.position.x = 0;
        // camera.position.y = - cos(frame / (100 - params.Intensity * 7.2) * 2) * (100 - params.Intensity * 7) + 5;
        // camera.position.z = 0;

        // // controls
        // controls = new OrbitControls(camera, renderer.domElement);
        // controls = new FirstPersonControls(camera, renderer.domElement);

        // controls.movementSpeed = 0;
        // controls.lookSpeed = 0.15;

        // controls.maxDistance = 0;

        controls.enableDamping = false;
        controls.enableRotate = true;
        controls.enableZoom = false;
        controls.enablePan = false;

        controls.rotateSpeed = 5;

        controls.minDistance = 0;

        const cameraPos = new THREE.Vector3(0, - cos(frame / (100 - params.Intensity * 7.2) * 2) * (100 - params.Intensity * 7) + 5, 0);
        camera.position.copy(cameraPos);

        const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
        controls.target.copy(cameraPos).addScaledVector(forward, 0.01);



    } else if (params.camInside == true) {

        params.camModel = false;
        params.camOutside = false;

        // controls
        // controls = new OrbitControls(camera, renderer.domElement);
        // controls = new TrackballControls(camera, renderer.domElement);

        controls.minPolarAngle = PI / 4;
        controls.maxPolarAngle = PI - PI / 4;

        controls.minDistance = 500;
        controls.maxDistance = 1450;

        controls.enableDamping = true;
        controls.enableRotate = true;
        controls.enableZoom = true;
        controls.enablePan = false;

        controls.dampingFactor = 0.05;

        controls.rotateSpeed = 1;
        controls.zoomSpeed = 1.1;
        controls.panSpeed = 1.1;


    } 
    /* else if (params.camOutside == true) {

        params.camModel = false;
        params.camInside = false;

        // // controls
        // // controls = new OrbitControls(camera, renderer.domElement);
        // // controls = new TrackballControls(camera, renderer.domElement);
        // // controls = new FirstPersonControls(camera, renderer.domElement);


        // controls = new FirstPersonControls(camera, renderer.domElement);
        // controls.movementSpeed = 150;
        // controls.lookSpeed = 0.15;

        // // if (pane.movementSpeed || !pane.lookSpeed || !pane.lookVertical) {
        // //   pane.addBinding(controls, "movementSpeed", { label: "Move Speed", min: 25, max: 500 });
        // //   pane.addBinding(controls, "lookSpeed", { label: "Look Speed", min: 0.01, max: 0.4, step: 0.01 });
        // //   pane.addBinding(controls, "lookVertical", { label: "Look Up / Down" });
        // // }

        // // pane.folderOutside.expanded = true;


        // controls.update(delta);

    }
    */

    controls.update();


}