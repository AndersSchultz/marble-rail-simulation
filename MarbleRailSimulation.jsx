import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

const MarbleRailSimulation = () => {
  const containerRef = useRef(null);
  const [isRunning, setIsRunning] = useState(false);
  const isRunningRef = useRef(false);

  useEffect(() => {
    isRunningRef.current = isRunning;
  }, [isRunning]);

  useEffect(() => {
    if (!containerRef.current) return;

    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/cannon.js/0.6.2/cannon.min.js';
    script.async = true;
    
    script.onload = () => {
      initSimulation();
    };
    
    document.body.appendChild(script);

    let animationId;
    let physicsWorld;
    let renderer;

    const initSimulation = () => {
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x1a1a2e);
      
      const camera = new THREE.PerspectiveCamera(
        75,
        containerRef.current.clientWidth / containerRef.current.clientHeight,
        0.1,
        1000
      );
      // Camera looking down from above
      camera.position.set(0, 20, 0);
      camera.lookAt(0, 0, 0);

      renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      containerRef.current.appendChild(renderer.domElement);

      // Removed axis helper for cleaner view

      physicsWorld = new CANNON.World();
      physicsWorld.gravity.set(0, -20, 0);
      physicsWorld.broadphase = new CANNON.NaiveBroadphase();
      physicsWorld.solver.iterations = 10;
      physicsWorld.defaultContactMaterial.friction = 0.05; // Reduced friction for easier movement
      physicsWorld.defaultContactMaterial.restitution = 0.6;

      const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
      scene.add(ambientLight);

      const mainLight = new THREE.DirectionalLight(0xffffff, 1.0);
      mainLight.position.set(10, 20, 10);
      mainLight.castShadow = true;
      scene.add(mainLight);

      const rightLight = new THREE.DirectionalLight(0xffffff, 0.8);
      rightLight.position.set(15, 10, 10);
      scene.add(rightLight);

      const fillLight = new THREE.PointLight(0x4488ff, 0.6);
      fillLight.position.set(-10, 15, 10);
      scene.add(fillLight);

      const metalMaterial = new THREE.MeshStandardMaterial({
        color: 0xaaaaaa,
        metalness: 0.95,
        roughness: 0.15
      });

      const createMarbleTexture = (color1, color2) => {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        
        const gradient = ctx.createLinearGradient(0, 0, 512, 512);
        gradient.addColorStop(0, color1);
        gradient.addColorStop(0.5, color2);
        gradient.addColorStop(1, color1);
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 512, 512);
        
        ctx.strokeStyle = color2;
        ctx.lineWidth = 2;
        for (let i = 0; i < 20; i++) {
          ctx.beginPath();
          ctx.moveTo(Math.random() * 512, Math.random() * 512);
          ctx.bezierCurveTo(
            Math.random() * 512, Math.random() * 512,
            Math.random() * 512, Math.random() * 512,
            Math.random() * 512, Math.random() * 512
          );
          ctx.stroke();
        }
        
        const texture = new THREE.CanvasTexture(canvas);
        return texture;
      };

      const tubeRadius = 1.0;
      const railRadius = 0.06;
      const numRails = 6; // 6 rails total, but we'll skip the upper 2
      const ringRadius = 8;
      const centerHeight = 8;

      // Create center curve - horizontal ring lying flat
      const curvePoints = [];
      const numCurvePoints = 60;
      
      for (let i = 0; i < numCurvePoints; i++) {
        const angle = (i / numCurvePoints) * Math.PI * 2;
        const x = ringRadius * Math.cos(angle);
        const y = 0; // Flat on ground
        const z = ringRadius * Math.sin(angle);
        
        curvePoints.push(new THREE.Vector3(x, y, z));
      }
      
      // No duplicates for a closed curve
      const centerCurve = new THREE.CatmullRomCurve3(curvePoints);
      centerCurve.closed = true;
      
      // Precompute consistent frames around the loop
      const pathSegments = 200;
      const frames = centerCurve.computeFrenetFrames(pathSegments, true);
      
      // Create rails using precomputed Frenet frames
      // Rail positions (arranged by size/distance from center):
      // Index 0: OUTER_RING (largest diameter)
      // Index 1: OUTER_ADJACENT_2 (second largest - currently hidden)
      // Index 2: OUTER_ADJACENT_1 (third largest)
      // Index 3: INNER_ADJACENT_2 (third smallest - currently hidden)
      // Index 4: INNER_ADJACENT_1 (second smallest)
      // Index 5: INNER_RING (smallest diameter)
      for (let railIdx = 0; railIdx < numRails; railIdx++) {
        // Show all rails now
        // if (railIdx === 3 || railIdx === 4) continue;

        const railAngle = (railIdx / numRails) * Math.PI * 2;
        const railPathPoints = [];
        const railDistance = tubeRadius + railRadius;
        
        // Sample 0..pathSegments-1 to avoid duplicating t=1
        for (let i = 0; i < pathSegments; i++) {
          const t = i / pathSegments;
          const centerPoint = centerCurve.getPointAt(t);
          const normal = frames.normals[i];
          const binormal = frames.binormals[i];
          
          const offset = normal.clone()
            .multiplyScalar(Math.cos(railAngle) * railDistance)
            .add(binormal.clone().multiplyScalar(Math.sin(railAngle) * railDistance));
          
          railPathPoints.push(centerPoint.clone().add(offset));
        }
        
        const railCurve = new THREE.CatmullRomCurve3(railPathPoints);
        railCurve.closed = true;
        
        const railGeometry = new THREE.TubeGeometry(railCurve, pathSegments, railRadius, 8, true);
        const railMesh = new THREE.Mesh(railGeometry, metalMaterial);
        railMesh.castShadow = true;
        scene.add(railMesh);
        
        // Physics segments
        const physicsSegments = 60;
        for (let i = 0; i < physicsSegments; i++) {
          const t1 = i / physicsSegments;
          let t2 = (i + 1) / physicsSegments;
          if (t2 > 1) t2 -= 1;
          
          const p1 = railCurve.getPointAt(t1);
          const p2 = railCurve.getPointAt(t2);
          
          const segLen = p1.distanceTo(p2);
          const midPt = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
          
          const physicsShape = new CANNON.Box(new CANNON.Vec3(railRadius, segLen / 2, railRadius));
          const physicsBody = new CANNON.Body({ mass: 0 });
          physicsBody.addShape(physicsShape);
          physicsBody.position.copy(midPt);
          
          const dir = new THREE.Vector3().subVectors(p2, p1).normalize();
          const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
          physicsBody.quaternion.set(quat.x, quat.y, quat.z, quat.w);
          
          physicsWorld.addBody(physicsBody);
        }
      }

      // Create marble - positioned on horizontal ring
      const marbles = [];
      const marbleRadius = tubeRadius * 0.85;
      
      // Position at 1 o'clock on horizontal ring
      const marbleAngle = Math.PI / 3;
      const marblePosX = ringRadius * Math.cos(marbleAngle);
      const marblePosY = 0; // On the ground level
      const marblePosZ = ringRadius * Math.sin(marbleAngle);
      
      // Yellow marker removed for clearer view
      
      const marbleTexture = createMarbleTexture('#ff6b6b', '#ee5555');
      const marbleMaterial = new THREE.MeshStandardMaterial({
        map: marbleTexture,
        metalness: 0.1,
        roughness: 0.2
      });
      
      const marbleMesh = new THREE.Mesh(
        new THREE.SphereGeometry(marbleRadius, 32, 32),
        marbleMaterial
      );
      marbleMesh.castShadow = true;
      marbleMesh.position.set(marblePosX, marblePosY, marblePosZ);
      scene.add(marbleMesh);

      const marbleShape = new CANNON.Sphere(marbleRadius);
      const marbleBody = new CANNON.Body({
        mass: 1,
        shape: marbleShape,
        linearDamping: 0.05, // Reduced damping for easier movement
        angularDamping: 0.05
      });
      marbleBody.position.set(marblePosX, marblePosY, marblePosZ);
      marbleBody.velocity.set(0, 0, 0);

      // Give the marble an initial kick when physics starts
      let initialKickApplied = false;
      
      physicsWorld.addBody(marbleBody);
      marbles.push({ mesh: marbleMesh, body: marbleBody });

      // Create second marble (blue) - positioned ahead of first marble
      const marble2Angle = marbleAngle + Math.PI / 6; // 30 degrees ahead
      const marble2PosX = ringRadius * Math.cos(marble2Angle);
      const marble2PosZ = ringRadius * Math.sin(marble2Angle);

      const marble2Texture = createMarbleTexture('#4ecdc4', '#2ba9a0');
      const marble2Material = new THREE.MeshStandardMaterial({
        map: marble2Texture,
        metalness: 0.1,
        roughness: 0.2
      });

      const marble2Mesh = new THREE.Mesh(
        new THREE.SphereGeometry(marbleRadius, 32, 32),
        marble2Material
      );
      marble2Mesh.castShadow = true;
      marble2Mesh.position.set(marble2PosX, marblePosY, marble2PosZ);
      scene.add(marble2Mesh);

      const marble2Body = new CANNON.Body({
        mass: 1,
        shape: marbleShape,
        linearDamping: 0.05,
        angularDamping: 0.05
      });
      marble2Body.position.set(marble2PosX, marblePosY, marble2PosZ);
      marble2Body.velocity.set(0, 0, 0);

      physicsWorld.addBody(marble2Body);
      marbles.push({ mesh: marble2Mesh, body: marble2Body });

      // Create third marble (yellow) - positioned ahead of second marble
      const marble3Angle = marble2Angle + Math.PI / 6; // 30 degrees ahead
      const marble3PosX = ringRadius * Math.cos(marble3Angle);
      const marble3PosZ = ringRadius * Math.sin(marble3Angle);

      const marble3Texture = createMarbleTexture('#ffd93d', '#ffb700');
      const marble3Material = new THREE.MeshStandardMaterial({
        map: marble3Texture,
        metalness: 0.1,
        roughness: 0.2
      });

      const marble3Mesh = new THREE.Mesh(
        new THREE.SphereGeometry(marbleRadius, 32, 32),
        marble3Material
      );
      marble3Mesh.castShadow = true;
      marble3Mesh.position.set(marble3PosX, marblePosY, marble3PosZ);
      scene.add(marble3Mesh);

      const marble3Body = new CANNON.Body({
        mass: 1,
        shape: marbleShape,
        linearDamping: 0.05,
        angularDamping: 0.05
      });
      marble3Body.position.set(marble3PosX, marblePosY, marble3PosZ);
      marble3Body.velocity.set(0, 0, 0);

      physicsWorld.addBody(marble3Body);
      marbles.push({ mesh: marble3Mesh, body: marble3Body });

      // Sound effect for kick using Web Audio API
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      
      const playKickSound = () => {
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        // Quick percussive "thump" sound
        oscillator.frequency.setValueAtTime(150, audioContext.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(50, audioContext.currentTime + 0.1);
        
        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.15);
        
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.15);
      };

      // Track keys pressed
      const keysPressed = {};

      // Keyboard handler for space bar kick
      const handleKeyDown = (event) => {
        keysPressed[event.code] = true;
        if (event.code === 'Space') {
          event.preventDefault();
          console.log('Space pressed, isRunning:', isRunningRef.current);
        }
      };

      const handleKeyUp = (event) => {
        keysPressed[event.code] = false;
      };

      // Add listeners to document to ensure they capture
      document.addEventListener('keydown', handleKeyDown);
      document.addEventListener('keyup', handleKeyUp);

      let lastTime = performance.now();
      let spacePressed = false;

      const animate = () => {
        const currentTime = performance.now();
        const deltaTime = Math.min((currentTime - lastTime) / 1000, 0.1);
        lastTime = currentTime;

        if (isRunningRef.current) {
          // Apply initial kick when physics starts
          if (!initialKickApplied) {
            initialKickApplied = true;
            console.log('Applying initial kick! isRunning:', isRunningRef.current);
            console.log('Marble position:', marbleBody.position);
            console.log('Marble velocity before:', marbleBody.velocity);

            const ballPos = marbleBody.position;
            const centerX = 0;
            const centerZ = 0;

            const dx = ballPos.x - centerX;
            const dz = ballPos.z - centerZ;

            const tangentX = dz;
            const tangentZ = -dx;

            const length = Math.sqrt(tangentX * tangentX + tangentZ * tangentZ);
            console.log('Tangent direction:', tangentX, tangentZ, 'length:', length);
            if (length > 0) {
              const kickStrength = 10; // Doubled from 5
              marbleBody.velocity.x = (tangentX / length) * kickStrength;
              marbleBody.velocity.z = (tangentZ / length) * kickStrength;
              console.log('Initial kick applied! New velocity:', marbleBody.velocity);
              playKickSound();
            }
          }

          // Handle space kick
          if (keysPressed['Space'] && !spacePressed) {
            spacePressed = true;
            console.log('Executing space kick!');

            // Calculate kick direction - tangent to the horizontal circle at ball's position
            const ballPos = marbleBody.position;
            const centerX = 0;
            const centerZ = 0;

            // Direction from center to ball (in XZ plane)
            const dx = ballPos.x - centerX;
            const dz = ballPos.z - centerZ;

            // Tangent direction (perpendicular to radial direction in XZ plane)
            const tangentX = dz;
            const tangentZ = -dx;

            // Normalize and apply kick force
            const length = Math.sqrt(tangentX * tangentX + tangentZ * tangentZ);
            console.log('Kick length:', length, 'dx:', dx, 'dz:', dz);
            if (length > 0) {
              const kickStrength = 16; // Doubled from 8
              marbleBody.velocity.x += (tangentX / length) * kickStrength;
              marbleBody.velocity.z += (tangentZ / length) * kickStrength;
              console.log('Space kick applied! New velocity:', marbleBody.velocity);
              playKickSound();
            }
          } else if (!keysPressed['Space']) {
            spacePressed = false;
          }

          physicsWorld.step(1 / 60, deltaTime, 3);
          for (let marble of marbles) {
            marble.mesh.position.copy(marble.body.position);
            marble.mesh.quaternion.copy(marble.body.quaternion);
          }
        }

        renderer.render(scene, camera);
        animationId = requestAnimationFrame(animate);
      };

      animate();

      const handleResize = () => {
        if (!containerRef.current) return;
        camera.aspect = containerRef.current.clientWidth / containerRef.current.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight);
      };

      window.addEventListener('resize', handleResize);

      containerRef.current.cleanup = () => {
        window.removeEventListener('resize', handleResize);
        document.removeEventListener('keydown', handleKeyDown);
        document.removeEventListener('keyup', handleKeyUp);
        if (animationId) cancelAnimationFrame(animationId);
        if (containerRef.current && renderer.domElement) {
          containerRef.current.removeChild(renderer.domElement);
        }
        renderer.dispose();
      };
    };

    return () => {
      if (containerRef.current && containerRef.current.cleanup) {
        containerRef.current.cleanup();
      }
      document.body.removeChild(script);
    };
  }, []);

  return (
    <div style={{ width: '100%', height: '100vh', position: 'relative' }}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
      <div style={{
        position: 'absolute',
        top: '20px',
        left: '20px',
        color: 'white',
        fontFamily: 'Arial, sans-serif',
        background: 'rgba(0,0,0,0.7)',
        padding: '15px',
        borderRadius: '8px'
      }}>
        <h3 style={{ margin: '0 0 10px 0' }}>Circular Ring Track</h3>
        <button
          onClick={() => setIsRunning(!isRunning)}
          style={{
            padding: '8px 16px',
            background: '#4ecdc4',
            border: 'none',
            borderRadius: '4px',
            color: 'white',
            cursor: 'pointer',
            fontWeight: 'bold'
          }}
        >
          {isRunning ? 'Pause' : 'Start Physics'}
        </button>
        <p style={{ margin: '10px 0 0 0', fontSize: '12px' }}>
          Top-down view of horizontal ring<br/>
          6 rails holding 3 marbles<br/>
          Press SPACE to kick the red marble!
        </p>
      </div>
    </div>
  );
};

export default MarbleRailSimulation;