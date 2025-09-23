// --- DOM Elements ---
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const player = document.getElementById('player');
const gameContainer = document.getElementById('game-container');
const scoreEl = document.getElementById('score');
const playerHealthBar = document.getElementById('player-health-bar');
const pauseBtn = document.getElementById('pause-btn');
const gameOverScreen = document.getElementById('game-over-screen');
const restartBtn = document.getElementById('restart-btn');
const pauseOverlay = document.getElementById('pause-overlay');

// --- Canvas Setup ---
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

// --- Game State Variables ---
let score = 0;
let isPaused = false;
let isGameOver = false;
let playerHealth = 100;
let playerX = window.innerWidth / 2;
let gameLoopInterval;
let spawnTimerId; // Crucial for true pause functionality

// --- Game Object Arrays ---
let projectiles = [];
let enemies = [];
let particles = [];
let powerUps = [];

// --- Object Pooling for Memory Efficiency ---
let enemyPool = [];
const ENEMY_POOL_SIZE = 25;

// --- Gameplay Settings ---
const PLAYER_DAMAGE = 20; // Damage taken per enemy that gets past
const PARTICLES_PER_EXPLOSION = 20;
let shootInterval = 150; // Milliseconds between shots (can be changed by power-ups)
let lastShotTime = 0;
let hasShield = false;

// =================================================================================
//  CONTENT ARRAYS
// =================================================================================

const sarcasticPopups = ["LOL", "NOT_INTERESTED", "AGREE?", "#CFBR", "INSIGHTFUL!", "GAME CHANGER!", "SO BRAVE"];

const fakeUserProfiles = [
    { name: "Chad Brogan", pic: "#6a1b9a" },
    { name: "Aspiring Influencer", pic: "#1565c0" },
    { name: "Crypto Guru", pic: "#d32f2f" },
    { name: "Thought Leader", pic: "#2e7d32" }
];

const enemyContent = [
    { text: "I'm hiring for an entry-level role. 15 years of experience in Quantum Computing required. #hiring", health: 4 },
    { text: "Just saw a bird. It reminded me that the sky is the limit if you just flap your wings. #motivation", health: 3 },
    { text: "My morning routine: 4:00 AM: Wake up. 4:01 AM: Post on LinkedIn. 4:02 AM: Go back to sleep.", health: 3 },
    { text: "CFBR", health: 1 },
    { text: "Interested!", health: 1 },
    { text: "Just closed a $10 million deal before my first coffee. Hustle never sleeps.", health: 5 },
    { text: "Agree?", health: 1 }
];

const smartEnemyProfiles = [
    { name: "Alex 'The Closer' Rodriguez", text: "Are you a 10x developer? I only hire winners. DM me your GitHub and prove it.", health: 8, pic: "#ff8f00" },
    { name: "Brenda from HR", text: "We value our employees. That's why we're offering a free pizza party instead of raises this year. #culture", health: 10, pic: "#d81b60" },
    { name: "Gary Vee Junior", text: "SLEEP IS FOR THE WEAK. CRUSH IT. GRIND. HUSTLE. Did you buy my NFT yet?", health: 7, pic: "#00838f" }
];


// =================================================================================
//  INITIALIZATION & GAME STATE
// =================================================================================

function init() {
    // Create the enemy object pool for memory efficiency
    for (let i = 0; i < ENEMY_POOL_SIZE; i++) {
        const enemyEl = document.createElement('div');
        enemyEl.style.display = 'none';
        gameContainer.insertBefore(enemyEl, canvas);
        enemyPool.push(enemyEl);
    }

    // Add all event listeners
    document.addEventListener('mousemove', movePlayer);
    document.addEventListener('click', shoot);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    pauseBtn.addEventListener('click', togglePause);
    restartBtn.addEventListener('click', resetGame);
    window.addEventListener('resize', () => {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    });

    // Start the game loop and enemy spawning
    gameLoopInterval = setInterval(gameLoop, 1000 / 60);
    spawnEnemy();
}

function resetGame() {
    // Return all active enemies to the pool
    enemies.forEach(enemy => {
        enemy.el.style.display = 'none';
        enemyPool.push(enemy.el);
    });

    // Clear all game state arrays efficiently
    enemies.length = 0;
    projectiles.length = 0;
    particles.length = 0;
    powerUps.forEach(p => p.el.remove());
    powerUps.length = 0;

    // Reset game variables
    playerHealth = 100;
    score = 0;
    isPaused = false;
    isGameOver = false;
    hasShield = false;
    shootInterval = 150;

    // Reset UI
    playerHealthBar.style.width = '100%';
    player.classList.remove('shielded');
    scoreEl.innerText = '0';
    pauseBtn.innerText = 'Pause';
    gameOverScreen.style.display = 'none';
    pauseOverlay.style.display = 'none';

    // Re-attach listeners
    document.addEventListener('mousemove', movePlayer);
    document.addEventListener('click', shoot);

    // Restart the enemy spawn loop
    clearTimeout(spawnTimerId);
    spawnEnemy();
}

function togglePause() {
    if (isGameOver) return;

    isPaused = !isPaused;
    pauseBtn.innerText = isPaused ? 'Resume' : 'Pause';
    pauseOverlay.style.display = isPaused ? 'flex' : 'none';

    if (isPaused) {
        clearTimeout(spawnTimerId); // Stop new enemies from being scheduled
    } else {
        spawnEnemy(); // Restart the spawn loop
    }
}

function handleVisibilityChange() {
    if (document.hidden && !isPaused && !isGameOver) {
        togglePause();
    }
}


// =================================================================================
//  PLAYER LOGIC
// =================================================================================

function movePlayer(e) {
    playerX = e.clientX;
    player.style.left = `${playerX}px`;
}

function shoot() {
    if (isPaused) return;
    const now = Date.now();
    if (now - lastShotTime < shootInterval) return; // Enforce fire rate
    lastShotTime = now;

    const rect = player.getBoundingClientRect();
    projectiles.push({
        x: rect.left + rect.width / 2,
        y: rect.top,
        width: 5,
        height: 10,
        speed: 8
    });
}

function playerTakeDamage(amount) {
    if (hasShield) {
        hasShield = false;
        player.classList.remove('shielded');
        return; // Shield absorbs the hit
    }

    playerHealth -= amount;
    playerHealthBar.style.width = `${Math.max(0, playerHealth)}%`;

    // Visual Feedback
    player.classList.add('player-hit');
    gameContainer.classList.add('shake');
    setTimeout(() => {
        player.classList.remove('player-hit');
        gameContainer.classList.remove('shake');
    }, 300);

    if (playerHealth <= 0 && !isGameOver) {
        isGameOver = true;
        isPaused = true;
        gameOverScreen.style.display = 'block';
        clearTimeout(spawnTimerId); // Stop all game activity
        document.removeEventListener('mousemove', movePlayer);
        document.removeEventListener('click', shoot);
    }
}

// =================================================================================
//  ENEMY LOGIC
// =================================================================================

function spawnEnemy() {
    if (enemyPool.length === 0) { // Pool is empty, try again shortly
        spawnTimerId = setTimeout(spawnEnemy, 500);
        return;
    }

    const enemyEl = enemyPool.pop(); // Get a recycled element from the pool
    let enemyData, type, className;
    const isSmart = Math.random() < 0.2; // 20% chance for a smart enemy

    if (isSmart) {
        enemyData = { ...smartEnemyProfiles[Math.floor(Math.random() * smartEnemyProfiles.length)] };
        type = 'smart';
        className = 'enemy smart-enemy';
    } else {
        enemyData = { ...enemyContent[Math.floor(Math.random() * enemyContent.length)] };
        const profile = fakeUserProfiles[Math.floor(Math.random() * fakeUserProfiles.length)];
        enemyData.pic = profile.pic;
        enemyData.name = profile.name;
        type = 'normal';
        className = 'enemy';
    }

    enemyEl.className = className;
    enemyEl.innerHTML = `
        <div class="health-bar-container"><div class="health-bar"></div></div>
        <div class="enemy-header"><div class="profile-pic" style="background-color: ${enemyData.pic};"></div><div class="user-info">${enemyData.name}</div></div>
        <div class="post-body">${enemyData.text}</div>`;

    const x = Math.random() * (window.innerWidth - 350) + 25;
    enemyEl.style.left = `${x}px`;
    enemyEl.style.top = '-200px';
    enemyEl.style.display = 'block';

    enemies.push({
        el: enemyEl, x, y: -200,
        speed: isSmart ? (Math.random() * 1.5 + 1) : (Math.random() * 1.5 + 0.5),
        health: enemyData.health, maxHealth: enemyData.health, type
    });

    if (!isPaused && !isGameOver) {
        spawnTimerId = setTimeout(spawnEnemy, Math.random() * 2500 + 1500);
    }
}

// =================================================================================
//  POWER-UP LOGIC
// =================================================================================

function spawnPowerUp(x, y) {
    const type = Math.random() < 0.5 ? 'shield' : 'rapid-fire';
    const powerUpEl = document.createElement('div');
    powerUpEl.className = `power-up ${type}`;
    powerUpEl.innerText = type === 'shield' ? 'S' : 'R';
    powerUpEl.style.left = `${x}px`;
    powerUpEl.style.top = `${y}px`;

    gameContainer.appendChild(powerUpEl);
    powerUps.push({ el: powerUpEl, x, y, speed: 2, type });
}

function activatePowerUp(type) {
    if (type === 'shield') {
        hasShield = true;
        player.classList.add('shielded');
    } else if (type === 'rapid-fire') {
        shootInterval = 50; // Greatly reduce shooting cooldown
        setTimeout(() => {
            shootInterval = 150; // Reset after 5 seconds
        }, 5000);
    }
}

// =================================================================================
//  GAME LOOP & UPDATES
// =================================================================================

function updateProjectiles() {
    for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        p.y -= p.speed;
        if (p.y < 0) {
            projectiles.splice(i, 1);
        } else {
            ctx.fillStyle = '#ffc371';
            ctx.fillRect(p.x, p.y, p.width, p.height);
        }
    }
}

function updateEnemies() {
    for (let i = enemies.length - 1; i >= 0; i--) {
        const enemy = enemies[i];
        enemy.y += enemy.speed;

        if (enemy.type === 'smart') {
            const direction = playerX - enemy.x;
            enemy.x += direction * 0.01; // Gently follow the player
            enemy.el.style.left = `${enemy.x}px`;
        }

        if (enemy.y > window.innerHeight) {
            enemy.el.style.display = 'none'; // Hide and return to pool
            enemyPool.push(enemy.el);
            enemies.splice(i, 1);
            playerTakeDamage(PLAYER_DAMAGE);
        } else {
            enemy.el.style.top = `${enemy.y}px`;
        }
    }
}

function updatePowerUps() {
    for (let i = powerUps.length - 1; i >= 0; i--) {
        const p = powerUps[i];
        p.y += p.speed;

        const playerRect = player.getBoundingClientRect();
        if (p.y > playerRect.top && p.y < playerRect.bottom && p.x > playerRect.left && p.x < playerRect.right) {
            activatePowerUp(p.type);
            p.el.remove();
            powerUps.splice(i, 1);
            continue;
        }

        if (p.y > window.innerHeight) {
            p.el.remove();
            powerUps.splice(i, 1);
        } else {
            p.el.style.top = `${p.y}px`;
        }
    }
}

function checkCollisions() {
    for (let i = projectiles.length - 1; i >= 0; i--) {
        for (let j = enemies.length - 1; j >= 0; j--) {
            const p = projectiles[i];
            const e = enemies[j];
            const rect = e.el.getBoundingClientRect();

            if (p && p.x > rect.left && p.x < rect.right && p.y > rect.top && p.y < rect.bottom) {
                projectiles.splice(i, 1);
                e.health--;

                const healthBar = e.el.querySelector('.health-bar');
                const healthPercent = (e.health / e.maxHealth) * 100;
                healthBar.style.width = `${healthPercent}%`;
                if (healthPercent < 30) healthBar.style.backgroundColor = '#d32f2f';
                else if (healthPercent < 60) healthBar.style.backgroundColor = '#fbc02d';

                if (e.health <= 0) {
                    createParticles(rect);
                    createSarcasticText(rect);
                    e.el.style.display = 'none'; // Hide and return to pool
                    enemyPool.push(e.el);
                    enemies.splice(j, 1);
                    updateScore(10);
                    if (Math.random() < 0.15) { // 15% chance to spawn power-up
                        spawnPowerUp(rect.left + rect.width / 2, rect.top + rect.height / 2);
                    }
                }
                break; // projectile can only hit one enemy
            }
        }
    }
}

function updateScore(points) {
    score += points;
    scoreEl.innerText = score;
}

// =================================================================================
//  VISUAL EFFECTS
// =================================================================================

function createParticles(rect) {
    for (let i = 0; i < PARTICLES_PER_EXPLOSION; i++) {
        particles.push({
            x: rect.left + rect.width / 2, y: rect.top + rect.height / 2,
            vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3,
            alpha: 1, color: `hsl(${Math.random() * 60 + 200}, 100%, 70%)`
        });
    }
}

function animateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= 0.02;
        if (p.alpha <= 0) {
            particles.splice(i, 1);
        } else {
            ctx.fillStyle = `hsla(${p.color.match(/\d+/g)[0]}, 100%, 70%, ${p.alpha})`;
            ctx.fillRect(p.x, p.y, 2, 2);
        }
    }
}

function createSarcasticText(rect) {
    const word = sarcasticPopups[Math.floor(Math.random() * sarcasticPopups.length)];
    const textEl = document.createElement('div');
    textEl.className = 'explosion-text';
    textEl.innerText = word;
    textEl.style.left = `${rect.left + rect.width / 2}px`;
    textEl.style.top = `${rect.top + rect.height / 2}px`;

    gameContainer.appendChild(textEl);

    setTimeout(() => {
        textEl.style.transform = `translate(-50%, -150%) scale(1.5)`;
        textEl.style.opacity = '0';
        setTimeout(() => textEl.remove(), 500);
    }, 10);
}

// =================================================================================
//  MAIN GAME LOOP
// =================================================================================

function gameLoop() {
    if (isPaused) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    updateProjectiles();
    updateEnemies();
    updatePowerUps();
    animateParticles();
    checkCollisions();
}

// --- Start the game ---
init();