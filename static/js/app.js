// Importar Three.js y los módulos necesarios
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

// Variables globales
let scene, camera, renderer, controls, composer, clock;
let objects = [];
let selectedObject = null;
let isEffectsEnabled = true;
let isWireframeEnabled = false;
let particleSystem;
let raycaster = new THREE.Raycaster();
let mouse = new THREE.Vector2();
let moveSpeed = 0.1;
let rotateSpeed = 0.05;
let keys = {};

// Inicialización
function init() {
    console.log("Inicializando escena 3D...");
    
    // Configuración de la escena
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050510);
    scene.fog = new THREE.FogExp2(0x050510, 0.001);

    // Configuración de la cámara
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 5, 15);

    // Configuración del renderizador
    const container = document.getElementById('scene-container');
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(window.devicePixelRatio);
    container.appendChild(renderer.domElement);

    // Controles de órbita
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.screenSpacePanning = false;
    controls.minDistance = 5;
    controls.maxDistance = 50;
    controls.maxPolarAngle = Math.PI / 2;

    // Configuración de luces
    setupLights();

    // Crear objetos
    createObjects();
    createParticleSystem();

    // Configurar efectos de post-procesado
    setupPostProcessing();

    // Eventos
    setupEventListeners();

    // Iniciar animación
    clock = new THREE.Clock();
    animate();

    // Ocultar pantalla de carga
    setTimeout(() => {
        const loadingScreen = document.getElementById('loading-screen');
        if (loadingScreen) {
            loadingScreen.style.opacity = '0';
            setTimeout(() => {
                loadingScreen.style.display = 'none';
            }, 500);
        }
    }, 1500);
}

// Configuración de luces
function setupLights() {
    const ambientLight = new THREE.AmbientLight(0x404040, 0.5);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(5, 10, 7);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    scene.add(directionalLight);

    // Luz de relleno
    const fillLight = new THREE.HemisphereLight(0xffffbb, 0x080820, 0.6);
    scene.add(fillLight);
}

// Crear objetos 3D
function createObjects() {
    // Crear piso
    const floorGeometry = new THREE.PlaneGeometry(100, 100);
    const floorMaterial = new THREE.MeshStandardMaterial({ 
        color: 0x333344,
        roughness: 0.8,
        metalness: 0.2
    });
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Crear objetos interactivos
    const geometries = [
        new THREE.BoxGeometry(2, 2, 2),
        new THREE.SphereGeometry(1, 32, 32),
        new THREE.ConeGeometry(1, 2, 32)
    ];

    const colors = [0x4CAF50, 0x2196F3, 0xFF5722];

    geometries.forEach((geometry, i) => {
        const material = new THREE.MeshStandardMaterial({
            color: colors[i % colors.length],
            roughness: 0.2,
            metalness: 0.7
        });

        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.x = (Math.random() - 0.5) * 10;
        mesh.position.y = geometry.parameters.radius || geometry.parameters.height / 2;
        mesh.position.z = (Math.random() - 0.5) * 10;
        mesh.rotation.x = Math.random() * Math.PI;
        mesh.rotation.y = Math.random() * Math.PI;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.isInteractive = true;
        
        // Añadir nombre único
        mesh.name = `object_${i}`;
        
        scene.add(mesh);
        objects.push(mesh);
    });

    // Actualizar contador de objetos
    updateObjectCount();
}

// Sistema de partículas
function createParticleSystem() {
    const particles = 1000;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particles * 3);
    const colors = new Float32Array(particles * 3);

    for (let i = 0; i < positions.length; i += 3) {
        // Posiciones aleatorias en una esfera
        const radius = 10 + Math.random() * 20;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        
        positions[i] = radius * Math.sin(phi) * Math.cos(theta);
        positions[i + 1] = radius * Math.sin(phi) * Math.sin(theta);
        positions[i + 2] = radius * Math.cos(phi);
        
        // Colores aleatorios
        colors[i] = Math.random() * 0.5 + 0.5; // R
        colors[i + 1] = Math.random() * 0.5 + 0.5; // G
        colors[i + 2] = Math.random() * 0.5 + 0.5; // B
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
        size: 0.5,
        vertexColors: true,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending
    });

    particleSystem = new THREE.Points(geometry, material);
    scene.add(particleSystem);
}

// Configuración de post-procesado
function setupPostProcessing() {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));

    const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        1.5,  // strength
        0.4,  // radius
        0.85  // threshold
    );
    composer.addPass(bloomPass);
}

// Configuración de eventos
function setupEventListeners() {
    window.addEventListener('resize', onWindowResize);
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('mousemove', onMouseMove);
    document.getElementById('toggle-effects')?.addEventListener('click', toggleEffects);
    document.getElementById('toggle-wireframe')?.addEventListener('click', toggleWireframe);
    document.getElementById('add-particle')?.addEventListener('click', addParticle);
}

// Funciones de interacción
function onMouseDown(event) {
    if (event.button === 0) { // Click izquierdo
        mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        mouse.y = - (event.clientY / window.innerHeight) * 2 + 1;
        
        raycaster.setFromCamera(mouse, camera);
        const intersects = raycaster.intersectObjects(objects);
        
        if (intersects.length > 0) {
            selectObject(intersects[0].object);
        } else {
            deselectObject();
        }
    }
}

function onMouseMove(event) {
    // Actualizar posición del ratón para el raycaster
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = - (event.clientY / window.innerHeight) * 2 + 1;
}

function selectObject(object) {
    if (selectedObject) {
        // Restaurar material del objeto previamente seleccionado
        if (selectedObject.userData.originalMaterial) {
            selectedObject.material = selectedObject.userData.originalMaterial;
        }
    }

    selectedObject = object;
    
    // Guardar material original
    object.userData.originalMaterial = object.material;
    
    // Resaltar objeto seleccionado
    const highlightMaterial = new THREE.MeshStandardMaterial({
        color: 0xffff00,
        emissive: 0xffff00,
        emissiveIntensity: 0.5,
        metalness: 0.7,
        roughness: 0.2
    });
    
    object.material = highlightMaterial;
}

function deselectObject() {
    if (selectedObject) {
        // Restaurar material original
        if (selectedObject.userData.originalMaterial) {
            selectedObject.material = selectedObject.userData.originalMaterial;
        }
        selectedObject = null;
    }
}

function toggleEffects() {
    isEffectsEnabled = !isEffectsEnabled;
    const button = document.getElementById('toggle-effects');
    if (button) {
        button.textContent = isEffectsEnabled ? 'Efectos ON' : 'Efectos OFF';
    }
}

function toggleWireframe() {
    isWireframeEnabled = !isWireframeEnabled;
    objects.forEach(obj => {
        if (obj.material) {
            if (Array.isArray(obj.material)) {
                obj.material.forEach(mat => {
                    mat.wireframe = isWireframeEnabled;
                });
            } else {
                obj.material.wireframe = isWireframeEnabled;
            }
        }
    });
}

function addParticle() {
    // Crear una nueva partícula en la posición de la cámara
    const geometry = new THREE.SphereGeometry(0.2, 8, 8);
    const material = new THREE.MeshBasicMaterial({
        color: new THREE.Color().setHSL(Math.random(), 0.7, 0.5)
    });
    const particle = new THREE.Mesh(geometry, material);
    
    // Posicionar frente a la cámara
    particle.position.copy(camera.position);
    particle.position.z -= 2;
    
    scene.add(particle);
    objects.push(particle);
    updateObjectCount();
}

function updateObjectCount() {
    const countElement = document.getElementById('object-count');
    if (countElement) {
        countElement.textContent = objects.length;
    }
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    
    if (composer) {
        composer.setSize(window.innerWidth, window.innerHeight);
    }
}

// Bucle de animación
function animate() {
    requestAnimationFrame(animate);
    
    const delta = clock.getDelta();
    
    // Actualizar controles
    if (controls) controls.update();
    
    // Actualizar partículas
    if (particleSystem) {
        const positions = particleSystem.geometry.attributes.position.array;
        for (let i = 0; i < positions.length; i += 3) {
            // Movimiento lento de las partículas
            positions[i] += (Math.random() - 0.5) * 0.05;
            positions[i + 1] += (Math.random() - 0.5) * 0.05;
            positions[i + 2] += (Math.random() - 0.5) * 0.05;
        }
        particleSystem.geometry.attributes.position.needsUpdate = true;
    }
    
    // Rotar objetos
    objects.forEach(obj => {
        if (obj !== selectedObject) {
            obj.rotation.y += 0.005;
        }
    });
    
    // Renderizar
    if (isEffectsEnabled && composer) {
        composer.render();
    } else {
        renderer.render(scene, camera);
    }
}

// Iniciar la aplicación cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
    init();
});