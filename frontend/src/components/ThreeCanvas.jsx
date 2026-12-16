import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export function ThreeCanvas({ mode = 'auto' }) {
  const containerRef = useRef(null);
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    const width = container.clientWidth || 480;
    const height = container.clientHeight || 220;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c0c16);
    scene.fog = new THREE.FogExp2(0x0c0c16, 0.08);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(7, 5, 10);
    camera.lookAt(0, 1.2, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = false;
    container.appendChild(renderer.domElement);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(10, 20, 10);
    scene.add(dirLight);

    const headlightLight = new THREE.SpotLight(0xffea00, 2, 15, Math.PI / 6, 0.5, 1);
    headlightLight.position.set(-1.8, 1.1, 0);
    headlightLight.target.position.set(-10, 0.5, 0);
    scene.add(headlightLight);
    scene.add(headlightLight.target);

    const roadGroup = new THREE.Group();
    scene.add(roadGroup);

    const roadGeo = new THREE.PlaneGeometry(80, 6);
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x22222a, roughness: 0.8 });
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    roadGroup.add(road);

    const lineGeo = new THREE.PlaneGeometry(2, 0.2);
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const roadLines = [];

    for (let i = 0; i < 15; i++) {
      const line = new THREE.Mesh(lineGeo, lineMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(-30 + i * 5, 0.01, 0);
      roadGroup.add(line);
      roadLines.push(line);
    }

    const grassGeo = new THREE.PlaneGeometry(80, 20);
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x0a140a, roughness: 0.9 });
    const grassFar = new THREE.Mesh(grassGeo, grassMat);
    grassFar.rotation.x = -Math.PI / 2;
    grassFar.position.set(0, -0.05, -13);
    roadGroup.add(grassFar);

    const grassNear = new THREE.Mesh(grassGeo, grassMat);
    grassNear.rotation.x = -Math.PI / 2;
    grassNear.position.set(0, -0.05, 13);
    roadGroup.add(grassNear);

    const sceneryItems = [];
    const createTree = (x, z) => {
      const tree = new THREE.Group();
      const trunkGeo = new THREE.CylinderGeometry(0.15, 0.15, 1.2);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033 });
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.6;
      tree.add(trunk);

      const leavesGeo = new THREE.ConeGeometry(0.8, 2, 5);
      const leavesMat = new THREE.MeshStandardMaterial({ color: 0x2e8b57, flatShading: true });
      const leaves = new THREE.Mesh(leavesGeo, leavesMat);
      leaves.position.y = 1.8;
      tree.add(leaves);

      tree.position.set(x, 0, z);
      scene.add(tree);
      sceneryItems.push({ mesh: tree, type: 'tree' });
    };

    for (let i = 0; i < 8; i++) {
      createTree(-25 + i * 8, -5 - Math.random() * 3);
      createTree(-21 + i * 8, 5 + Math.random() * 3);
    }

    const vehicleGroup = new THREE.Group();
    scene.add(vehicleGroup);
    let wheels = [];

    const buildAutoRickshaw = () => {
      while (vehicleGroup.children.length > 0) {
        vehicleGroup.remove(vehicleGroup.children[0]);
      }
      wheels = [];

      const base = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 0.3, 1.2),
        new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5 })
      );
      base.position.y = 0.55;
      vehicleGroup.add(base);

      const topMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 1.1, 1.15),
        new THREE.MeshStandardMaterial({ color: 0xffcc00, roughness: 0.3 })
      );
      topMesh.position.set(0.2, 1.2, 0);
      vehicleGroup.add(topMesh);

      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.9, 1.15),
        new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.5 })
      );
      cabin.position.set(-0.8, 1.0, 0);
      vehicleGroup.add(cabin);

      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.6, 1.0),
        new THREE.MeshStandardMaterial({ color: 0x88ccff, transparent: true, opacity: 0.6 })
      );
      glass.position.set(-1.21, 1.1, 0);
      vehicleGroup.add(glass);

      const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.25, 12);
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.9 });

      [
        [0.6, 0.35, 0.6],
        [0.6, 0.35, -0.6],
        [-0.8, 0.35, 0],
      ].forEach(([x, y, z]) => {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(x, y, z);
        vehicleGroup.add(wheel);
        wheels.push(wheel);
      });
    };

    const buildCab = () => {
      while (vehicleGroup.children.length > 0) {
        vehicleGroup.remove(vehicleGroup.children[0]);
      }
      wheels = [];

      const base = new THREE.Mesh(
        new THREE.BoxGeometry(2.8, 0.5, 1.3),
        new THREE.MeshStandardMaterial({ color: 0x4facfe, roughness: 0.2 })
      );
      base.position.y = 0.65;
      vehicleGroup.add(base);

      const topMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 0.6, 1.25),
        new THREE.MeshStandardMaterial({ color: 0x11111d, roughness: 0.4 })
      );
      topMesh.position.set(-0.1, 1.15, 0);
      vehicleGroup.add(topMesh);

      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.45, 1.26),
        new THREE.MeshStandardMaterial({ color: 0x88ccff, transparent: true, opacity: 0.5 })
      );
      glass.position.set(-0.1, 1.15, 0);
      vehicleGroup.add(glass);

      const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.25, 12);
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.9 });

      [
        [-0.8, 0.35, 0.65],
        [-0.8, 0.35, -0.65],
        [0.8, 0.35, 0.65],
        [0.8, 0.35, -0.65],
      ].forEach(([x, y, z]) => {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(x, y, z);
        vehicleGroup.add(wheel);
        wheels.push(wheel);
      });
    };

    if (mode === 'cab') {
      buildCab();
      headlightLight.color.setHex(0xe0f2fe);
    } else {
      buildAutoRickshaw();
      headlightLight.color.setHex(0xffea00);
    }

    let animationFrameId;
    const clock = new THREE.Clock();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      const delta = clock.getDelta();
      const currentSpeed = speed * (mode === 'cab' ? 22 : 14);

      roadLines.forEach((line) => {
        line.position.x -= currentSpeed * delta;
        if (line.position.x < -30) {
          line.position.x += 75;
        }
      });

      sceneryItems.forEach((item) => {
        item.mesh.position.x -= currentSpeed * delta;
        if (item.mesh.position.x < -35) {
          item.mesh.position.x = 35 + Math.random() * 5;
        }
      });

      wheels.forEach((wheel) => {
        wheel.rotation.y -= currentSpeed * 1.8 * delta;
      });

      const time = clock.getElapsedTime();
      const vibration = Math.sin(time * (mode === 'cab' ? 15 : 28)) * (mode === 'cab' ? 0.015 : 0.035);
      vehicleGroup.position.y = vibration;
      vehicleGroup.rotation.z = Math.sin(time * 8) * (mode === 'cab' ? 0.005 : 0.015);

      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      const newWidth = container.clientWidth;
      const newHeight = container.clientHeight;
      if (!newWidth || !newHeight) return;
      camera.aspect = newWidth / newHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(newWidth, newHeight);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
      if (renderer && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
      scene.clear();
    };
  }, [mode, speed]);

  return (
    <div className="canvas-container" ref={containerRef}>
      <div className="canvas-overlay">
        <h4>MetriGo Drive 3D</h4>
        <span>
          {mode === 'cab'
            ? 'Cab Cruiser'
            : mode === 'public' || mode === 'metro' || mode === 'bus'
            ? 'Public Transit'
            : 'Yellow Rickshaw'}{' '}
          Simulation
        </span>
      </div>

      <div className="canvas-controls">
        <button
          type="button"
          className="canvas-btn"
          style={{ borderColor: speed === 0 ? 'var(--accent-red)' : '' }}
          onClick={() => setSpeed(0)}
        >
          Stop
        </button>
        <button
          type="button"
          className="canvas-btn"
          style={{ borderColor: speed === 1 ? 'var(--accent-cyan)' : '' }}
          onClick={() => setSpeed(1)}
        >
          Cruise
        </button>
        <button
          type="button"
          className="canvas-btn"
          style={{ borderColor: speed === 2 ? 'var(--accent-cyan)' : '' }}
          onClick={() => setSpeed(2)}
        >
          Turbo
        </button>
      </div>
    </div>
  );
}
