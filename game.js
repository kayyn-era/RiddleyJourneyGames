// Konfigurasi Game
const config = {
    parent: 'game-container',
    type: Phaser.AUTO,
    width: 800,
    height: 600,
    physics: {
        default: 'arcade',
        arcade: {
            gravity: { y: 300 },
            debug: false
        }
    },
    backgroundColor: '#333333',
    scene: {
        preload: preload,
        create: create,
        update: update
    }
};

const game = new Phaser.Game(config);

let player;
let cursors;
let spaceKey;
let riddleText;
let isQuizActive = false;
let score = 0;
let scoreText;
let gameStarted = false;
let isGameOver = false;

// --- BANK KUIS ---
const quizzes = [
    { question: "Apa singkatan dari AI?", answers: ["Advance Input", "Automated Interface", "Artificial Intelligance"], correct: "Artificial Intelligance" },
    { question: "Apa itu Machine Learning?", answers: ["Proses memprogram komputer", "Teknik analisis data statistik", "Kemampuan mesin belajar dari data"], correct: "Kemampuan mesin belajar dari data" },
    { question: "Apa itu cloud computing?", answers: ["penyimpanan dan pengolahan data online", "Jaringan komputer lokal", "Penyimpanan data lokal"], correct: "penyimpanan dan pengolahan data online" },
    { question: "Apa itu Big Data", answers: ["Data yang kecil dan terstruktur", "Data yang besar dan tidak terstruktur", "Data yang tidak penting"], correct: "Data yang besar dan tidak terstruktur" },
    { question: "Apa itu internet of Things (loT)?", answers: ["jaringan komputer lokal", "jaringan perangkat yang terhubung ke internet", "sistem operasi komputer"], correct: "jaringan perangkat yang terhubung ke internet"},
    { question: "Apa itu Blockchain?", answers: ["keamanan fisik komputer", "keamanan jaringan komputer", "keamanan data dan sistem komputer dari ancaman"], correct: "keamanan data dan sistem komputer dari ancaman" },
    { question: "Apa itu Natural Languaage Pricessing (NLP)?", answers: ["Kemampuan mesin memahami bahasa manusia", "Kemampuan mesin menghasilkan bahasa manusia", "Kemampuan mesin menerjemahkan bahasa"], correct: "Kemampuan mesin memahami bahasa manusia" },
    { question: "Apa itu Deep Learning", answers: ["Teknik machine learning dengan jaringan saraf sederhana", "Teknik machine learning dengan jaringan saraf kompleks", "Teknik analisis data statistik"], correct: "Teknik machine learning dengan jaringan saraf kompleks" },
    { question: "Apa itu API(Application Programming Interface)?", answers: ["Antarmuka pengguna grafis", "Antarmuka pemrograman aplikasi", "Protokol jaringan komputer"], correct: "Antarmuka pemrograman aplikasi" },
    { question: "Pada tahun berapa AI dikenalkan?", answers: ["1956", "1969", "1984"], correct: "1956" }
];
let currentQuizIndex = 0;

// 1. PRELOAD: Memuat aset (gambar, suara, dll.)
function preload ()
{
    // Muat assets sesuai nama yang Anda minta
    this.load.image('background', 'asset/platform.jpg'); // digunakan sebagai background/baground
    this.load.image('ground', 'asset/ground.jpg'); // platform/ground (gunakan sama atau berbeda file sesuai kebutuhan)
    this.load.image('miko', 'asset/miko_char.jpg'); // pemain
    this.load.image('riddle_gate', 'asset/gate.jpg'); // gerbang kuis
}

// 2. CREATE: Membuat objek game saat game dimulai
function create ()
{
    // Perluas dunia horizontal agar ada lebih banyak rintangan
    const worldWidth = 8000;
    // === Background (besar) - gunakan tileSprite agar background dapat diulang sepanjang dunia ===
    // tileSprite akan mengisi area horizontal seluas worldWidth dan dapat digulirkan secara otomatis
    this.background = this.add.tileSprite(0, 0, worldWidth, 600, 'background').setOrigin(0, 0).setScrollFactor(1);
    // set bounds fisika dan kamera
    this.physics.world.setBounds(0, 0, worldWidth, 600);
    this.cameras.main.setBounds(0, 0, worldWidth, 600);

    // === Platforms (ground) ===
    const platforms = this.physics.add.staticGroup();
    // buat ground lebar penuh sepanjang dunia
    const ground = platforms.create(worldWidth/2, 568, 'ground');
    ground.setDisplaySize(worldWidth, 64);
    ground.refreshBody();

    // === Player (Miko) ===
    player = this.physics.add.sprite(100, 450, 'miko');
    player.setBounce(0.1);
    player.setCollideWorldBounds(true);
    // kecilkan karakter sedikit sesuai permintaan
    player.setScale(0.5);
    // sesuaikan ukuran body agar deteksi colision lebih pas setelah scaling
    if (player.body) {
        player.body.setSize(player.displayWidth * 0.7, player.displayHeight * 0.9);
    }
    // Matikan gravitasi sementara sampai pemain menekan START
    if (player.body) player.body.allowGravity = false;

    // Collider antara player dan platform
    // gunakan callback untuk mendeteksi apakah pemain mendarat di ground setelah jatuh dari platform tantangan
    const groundRef = ground;
    this.lastTouchedPlatform = null;
    this.wasOnChallenge = false;
    this.fallStartY = null;
    this.physics.add.collider(player, platforms, function(playerObj, platformObj) {
        // catat platform terakhir yang disentuh
        this.lastTouchedPlatform = platformObj;
        const isChallenge = !!platformObj.getData('isChallenge');
        // jika mendarat di ground
        if (platformObj === groundRef) {
            // jika sebelumnya pemain jatuh dari platform yang ditandai challenge dan ada fallStartY
            if (this.wasOnChallenge && this.fallStartY) {
                const fallDistance = playerObj.y - this.fallStartY;
                if (fallDistance > 100) {
                    // temukan platform tantangan sebelumnya dan pastikan belum dipicu
                    // kita simpan lastChallengeRef
                    if (this.lastChallengeRef && !this.lastChallengeRef.getData('triggered')) {
                        this.lastChallengeRef.setData('triggered', true);
                        initiateQuiz.call(this, playerObj, null);
                    } else {
                        initiateQuiz.call(this, playerObj, null);
                    }
                }
            }
            // reset status
            this.wasOnChallenge = false;
            this.fallStartY = null;
            this.lastChallengeRef = null;
        } else {
            // mendarat di platform melayang atau moving platform
            const platIsChallenge = !!platformObj.getData('isChallenge');
            if (platIsChallenge) {
                this.wasOnChallenge = true;
                this.lastChallengeRef = platformObj;
            } else {
                this.wasOnChallenge = false;
                this.lastChallengeRef = null;
            }
            // reset fall start Y (we will set it when player leaves platform in update)
            this.fallStartY = null;
        }
    }, null, this);

    // === Gate (rintangan) ===
    const riddleGate = this.physics.add.staticSprite(700, 500, 'riddle_gate');
    riddleGate.setScale(0.6);
    riddleGate.refreshBody && riddleGate.refreshBody();

    // Tambahkan beberapa platform melayang sebagai rintangan (beberapa jadi 'challenge')
    const floating = [
        { x: 600, y: 420, challenge: true },
        { x: 900, y: 350, challenge: false },
        { x: 1400, y: 420, challenge: true },
        { x: 1700, y: 300, challenge: false },
        { x: 2200, y: 380, challenge: true },
        { x: 2600, y: 330, challenge: false },
        { x: 3000, y: 420, challenge: true },
        { x: 3400, y: 350, challenge: false },
        { x: 3800, y: 400, challenge: true },
        { x: 4200, y: 360, challenge: false },
        { x: 4700, y: 430, challenge: true },
        { x: 5200, y: 320, challenge: false },
        { x: 5600, y: 380, challenge: true },
        { x: 6100, y: 340, challenge: false },
        { x: 6600, y: 420, challenge: true },
        { x: 7100, y: 360, challenge: false }
    ];
    floating.forEach(p => {
        const pPlat = platforms.create(p.x, p.y, 'ground');
        pPlat.setDisplaySize(220, 32);
        pPlat.refreshBody();
        if (p.challenge) {
            // tandai sebagai tantangan: beri data dan warna (tint)
            pPlat.setTint(0xffcc00);
            pPlat.setData('isChallenge', true);
            pPlat.setData('triggered', false);
        } else {
            pPlat.setData('isChallenge', false);
        }
        // tandai sebagai block yang bisa dihitung dilewati
        pPlat.setData('isBlock', true);
        pPlat.setData('passed', false);
    });

    // Tambahkan platform bergerak (horizontal)
    this.movingPlatforms = this.physics.add.group({ allowGravity: false, immovable: true });
    const moveDefs = [
        { x: 1100, y: 460, dx: 200 },
        { x: 2000, y: 360, dx: 300 },
        { x: 2800, y: 420, dx: 250 },
        { x: 3600, y: 380, dx: 300 },
        { x: 4400, y: 420, dx: 250 },
        { x: 5200, y: 360, dx: 280 },
        { x: 6000, y: 400, dx: 320 }
    ];
    moveDefs.forEach((m, idx) => {
        const mp = this.movingPlatforms.create(m.x, m.y, 'ground');
        mp.setDisplaySize(180, 28);
        mp.refreshBody && mp.refreshBody();
        mp.body.allowGravity = false;
        mp.body.immovable = true;
        mp.setData('isChallenge', idx % 2 === 0); // beberapa jadi challenge
        mp.setData('triggered', false);
        if (mp.getData('isChallenge')) mp.setTint(0xffaa00);
        mp.setData('isBlock', true);
        mp.setData('passed', false);
        // tween bergerak bolak-balik
        this.tweens.add({
            targets: mp,
            x: m.x + m.dx,
            duration: 2000 + idx * 600,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut'
        });
    });
    // tambahkan collider antara player dan movingPlatforms
    this.physics.add.collider(player, this.movingPlatforms);

    // === Gates (rintangan-kuis) - banyak gate di beberapa posisi ===
    this.gates = this.physics.add.staticGroup();
    const gatePositions = [
        { x: 700, y: 500 },
        { x: 1200, y: 400 },
        { x: 1900, y: 500 },
        { x: 2600, y: 450 },
        { x: 3500, y: 420 },
        { x: 4800, y: 460 },
        { x: 6400, y: 430 }
    ];
    gatePositions.forEach((gp, idx) => {
        const g = this.gates.create(gp.x, gp.y, 'riddle_gate');
        g.setScale(0.6);
        g.refreshBody && g.refreshBody();
        g.name = 'gate' + idx;
    });

    // Overlap untuk memicu kuis pada setiap gate
    this.physics.add.overlap(player, this.gates, function(p, g) { initiateQuiz.call(this, p, g); }, null, this);

    // --- Collectibles (bintang) ---
    this.stars = this.physics.add.group();
    const starPositions = [600, 900, 1400, 1700, 2200, 2600, 3000, 3400, 3800, 4200, 4700, 5200, 5600, 6100, 6600, 7100];
    starPositions.forEach((x, i) => {
        const s = this.stars.create(x, 200 + (i % 3) * 40, 'miko'); // temporary reuse sprite (replace with star image if available)
        s.setScale(0.15);
        s.body.allowGravity = false;
        s.setData('collected', false);
    });
    this.physics.add.overlap(player, this.stars, collectStar, null, this);

    // === Kontrol ===
    cursors = this.input.keyboard.createCursorKeys();
    // tambahkan Space sebagai alternatif tombol lompat
    spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

    // === UI text awal (disembunyikan) - tetap di kamera dengan scrollFactor 0 ===
    riddleText = this.add.text(400, 100, '', { fontSize: '24px', fill: '#ffffff', align: 'center', wordWrap: { width: 700 } })
        .setOrigin(0.5)
        .setDepth(101)
        .setScrollFactor(0)
        .setVisible(false);

    // Skor
    scoreText = this.add.text(16, 16, 'Score: 0', { fontSize: '20px', fill: '#fff' })
        .setScrollFactor(0)
        .setDepth(200);

    // container untuk tombol jawaban
    this.quizButtons = this.add.group();

    // camera follow player
    this.cameras.main.startFollow(player, true, 0.1, 0.1);

    // flag
    isQuizActive = false;

    // --- START overlay/button ---
    this.startOverlay = this.add.rectangle(400, 300, 820, 620, 0x000000, 0.7).setDepth(300).setScrollFactor(0);
    this.startTitle = this.add.text(400, 240, 'RIDDLE JOURNEY', { fontSize: '40px', fill: '#fff' }).setOrigin(0.5).setDepth(301).setScrollFactor(0);
    this.startBtn = this.add.text(400, 340, 'START', { fontSize: '28px', backgroundColor: '#ffffff', color: '#000000', padding: { x: 20, y: 10 } }).setOrigin(0.5).setDepth(302).setScrollFactor(0).setInteractive({ useHandCursor: true });
    this.startBtn.on('pointerdown', () => { startGame.call(this); });
}

// 3. UPDATE: Logika game yang berjalan setiap frame
function update ()
{
    if (!gameStarted || isGameOver) return;
    if (isQuizActive) {
        player.setVelocityX(0);
        return;
    }

    // Pergerakan horizontal
    if (cursors.left.isDown) {
        player.setVelocityX(-160);
        player.flipX = true;
    } else if (cursors.right.isDown) {
        player.setVelocityX(160);
        player.flipX = false;
    } else {
        player.setVelocityX(0);
    }

    // Lompat: gunakan JustDown agar tidak lompat terus saat tombol ditekan terus
    const jumped = Phaser.Input.Keyboard.JustDown(cursors.up) || Phaser.Input.Keyboard.JustDown(spaceKey);
    if (jumped && (player.body.blocked.down || player.body.touching.down)) {
        player.setVelocityY(-330);
    }

    // Game over jika jatuh di bawah batas dunia
    if (player.y > this.physics.world.bounds.height + 50) {
        handleGameOver.call(this);
    }

    // DETEKSI: jika pemain meninggalkan platform tantangan, set fallStartY
    if (this.wasOnChallenge && !this.fallStartY) {
        // jika pemain tidak menyentuh tanah (mulai jatuh)
        if (!(player.body.blocked.down || player.body.touching.down)) {
            this.fallStartY = player.y;
        }
    }

    // DETEKSI: hitung block yang sudah dilewati (baik static floating maupun moving)
    if (!isQuizActive) {
        // static platforms group 'platforms' is not stored on 'this' so find via physics world
        // but we have movingPlatforms on this
        // iterate all children in physics world with body and data 'isBlock'
        const bodies = this.physics.world.bodies.entries;
        for (let i = 0; i < bodies.length; i++) {
            const b = bodies[i];
            if (!b.gameObject) continue;
            const go = b.gameObject;
            if (!go.getData) continue;
            if (!go.getData('isBlock')) continue;
            if (go.getData('passed')) continue;
            // if player has moved past the block center
            if (player.x > go.x + 20) {
                go.setData('passed', true);
                // increment counter on this
                this.passedBlocks = (this.passedBlocks || 0) + 1;
                // when passed 2 blocks, trigger quiz above current block
                if (this.passedBlocks >= 2) {
                    this.passedBlocks = 0;
                    // show quiz above this block (world coords)
                    const worldX = go.x;
                    const worldY = go.y - 120;
                    initiateQuiz.call(this, player, go, worldX, worldY);
                    break; // avoid multiple triggers this frame
                }
            }
        }
    }
}

// --- FUNGSI KUIS KHUSUS ---

// Fungsi untuk memulai kuis
function initiateQuiz (player, gate, worldX, worldY) {
    if (isQuizActive) return;
    isQuizActive = true;

    const currentQuiz = quizzes[currentQuizIndex];

    // compute UI world position: prefer provided worldX/worldY, else use gate coordinates, else center on screen
    let uiX = 400, uiY = 300;
    if (typeof worldX === 'number' && typeof worldY === 'number') {
        uiX = worldX; uiY = worldY;
    } else if (gate && gate.x && gate.y) {
        uiX = gate.x; uiY = gate.y - 120;
    } else if (player && player.x && player.y) {
        uiX = player.x; uiY = player.y - 120;
    }

    // overlay kecil di atas rintangan (dalam koordinat dunia)
    if (this.quizOverlay) this.quizOverlay.destroy();
    this.quizOverlay = this.add.rectangle(uiX, uiY, 360, 220, 0x000000, 0.8)
        .setDepth(100)
        .setScrollFactor(1);

    // tampilkan pertanyaan di atas rintangan
    if (riddleText) riddleText.destroy();
    this.worldRiddleText = this.add.text(uiX, uiY - 60, currentQuiz.question, { fontSize: '18px', fill: '#ffffff', align: 'center', wordWrap: { width: 320 } })
        .setOrigin(0.5)
        .setDepth(101)
        .setScrollFactor(1);

    // buat tombol jawaban interaktif di dunia
    this.quizButtons.clear(true, true);
    const startY = uiY - 10;
    const gap = 50;
    for (let i = 0; i < currentQuiz.answers.length; i++) {
        const ans = currentQuiz.answers[i];
        const btn = this.add.text(uiX, startY + i * gap, ans, { fontSize: '16px', backgroundColor: '#ffffff', color: '#000000', padding: { x: 8, y: 6 } })
            .setOrigin(0.5)
            .setDepth(102)
            .setScrollFactor(1)
            .setInteractive({ useHandCursor: true });

        btn.on('pointerdown', () => {
            checkAnswer.call(this, ans, currentQuiz, gate, btn);
        });

        this.quizButtons.add(btn);
    }
}

// Fungsi untuk memeriksa jawaban
function checkAnswer(selectedAnswer, quizData, gate) {
    // tutup UI kuis
    isQuizActive = false;
    if (this.quizOverlay) { this.quizOverlay.destroy(); this.quizOverlay = null; }
    riddleText.setVisible(false);
    this.quizButtons.clear(true, true);

    if (selectedAnswer === quizData.correct) {
        // Benar: beri skor, buka gate (destroy)
        score += 10;
        scoreText.setText('Score: ' + score);
        const ok = this.add.text((gate && gate.x) ? gate.x : this.cameras.main.worldView.centerX, (gate && gate.y) ? gate.y + 80 : this.cameras.main.worldView.centerY + 120, 'BENAR! Gerbang Terbuka! +10', { fontSize: '20px', fill: '#0f0' }).setOrigin(0.5).setDepth(103).setScrollFactor(1);
        this.time.delayedCall(1200, () => { ok.destroy(); });
        // hilangkan gate
        gate.destroy && gate.destroy();
        currentQuizIndex = (currentQuizIndex + 1) % quizzes.length;
    } else {
        const no = this.add.text((gate && gate.x) ? gate.x : this.cameras.main.worldView.centerX, (gate && gate.y) ? gate.y + 80 : this.cameras.main.worldView.centerY + 120, 'SALAH! Coba lagi nanti.', { fontSize: '20px', fill: '#f00' }).setOrigin(0.5).setDepth(103).setScrollFactor(1);
        // penalti dorongan mundur
        player.setVelocityX(-200);
        this.time.delayedCall(1200, () => { no.destroy(); });
    }
}

function collectStar(playerObj, star) {
    if (star.getData('collected')) return;
    star.setData('collected', true);
    star.destroy();
    score += 5;
    scoreText.setText('Score: ' + score);
    const s = this.add.text(120, 20, '+5', { fontSize: '18px', fill: '#ffd700' }).setDepth(210).setScrollFactor(0);
    this.time.delayedCall(800, () => { s.destroy(); });
}

// Mulai permainan setelah menekan tombol START
function startGame() {
    // aktifkan gravitasi dan hilangkan overlay
    if (this.startOverlay) { this.startOverlay.destroy(); this.startOverlay = null; }
    if (this.startBtn) { this.startBtn.destroy(); this.startBtn = null; }
    if (this.startTitle) { this.startTitle.destroy(); this.startTitle = null; }
    if (player && player.body) player.body.allowGravity = true;
    gameStarted = true;
}

// Tangani Game Over
function handleGameOver() {
    if (isGameOver) return;
    isGameOver = true;
    // pause physics
    this.physics.pause();
    // overlay Game Over
    this.gameOverOverlay = this.add.rectangle(400, 300, 820, 620, 0x000000, 0.8).setDepth(400).setScrollFactor(0);
    this.gameOverText = this.add.text(400, 260, 'GAME OVER', { fontSize: '48px', fill: '#ff3333' }).setOrigin(0.5).setDepth(401).setScrollFactor(0);
    this.restartBtn = this.add.text(400, 360, 'RESTART', { fontSize: '28px', backgroundColor: '#ffffff', color: '#000000', padding: { x: 20, y: 10 } }).setOrigin(0.5).setDepth(402).setScrollFactor(0).setInteractive({ useHandCursor: true });
    this.restartBtn.on('pointerdown', () => {
        score = 0;
        currentQuizIndex = 0;
        isGameOver = false;
        gameStarted = false;
        this.scene.restart();
    });
}