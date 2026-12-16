const TERRAINS = [
    { type: 'wood', color: '#27ae60', label: 'Forêt', commodity: 'paper' },
    { type: 'brick', color: '#c0392b', label: 'Colline', commodity: null },
    { type: 'sheep', color: '#8bc34a', label: 'Pré', commodity: 'cloth' },
    { type: 'wheat', color: '#f1c40f', label: 'Champs', commodity: null },
    { type: 'ore', color: '#7f8c8d', label: 'Montagne', commodity: 'coin' },
    { type: 'desert', color: '#e6c88a', label: 'Désert', commodity: null }
];

const CARD_LABELS = {
    wood: '🌲 Bois', brick: '🧱 Argile', sheep: '🐑 Mouton', wheat: '🌾 Blé', ore: '⛰️ Minerai',
    cloth: '🧵 Drap', coin: '🪙 Pièce', paper: '📜 Papier'
};

const PORT_TYPES = [
    { type: '3:1', label: '⚓ 3:1', res: null },
    { type: '3:1', label: '⚓ 3:1', res: null },
    { type: '3:1', label: '⚓ 3:1', res: null },
    { type: '3:1', label: '⚓ 3:1', res: null },
    { type: '2:1', label: '🌲 2:1', res: 'wood' },
    { type: '2:1', label: '🧱 2:1', res: 'brick' },
    { type: '2:1', label: '🐑 2:1', res: 'sheep' },
    { type: '2:1', label: '🌾 2:1', res: 'wheat' },
    { type: '2:1', label: '⛰️ 2:1', res: 'ore' }
];

const PROGRESS_DECKS = {
    trade: [
        { id: 'monopoly', name: 'Monopole de Ressource', desc: 'Prenez 2 cartes d’une ressource au choix aux adversaires.' },
        { id: 'merchant_fleet', name: 'Flotte Marchande', desc: 'Échangez immédiatement 1 ressource contre 2 ressources au choix.' },
        { id: 'commercial_harbor', name: 'Port Commercial', desc: 'Recevez 1 marchandise de chaque type (Drap, Pièce, Papier).' }
    ],
    politics: [
        { id: 'warlord', name: 'Seigneur de Guerre', desc: 'Activez gratuitement tous vos chevaliers sur le plateau.' },
        { id: 'constitution', name: 'Constitution (+1 PV)', desc: 'Carte Point de Victoire immédiat (+1 PV permanent).' },
        { id: 'diplomat', name: 'Diplomate', desc: 'Construisez gratuitement 1 route sur le plateau.' }
    ],
    science: [
        { id: 'alchemist', name: 'Alchimiste', desc: 'Recevez immédiatement 2 ressources et 1 marchandise au choix.' },
        { id: 'printer', name: 'Imprimerie (+1 PV)', desc: 'Carte Point de Victoire immédiat (+1 PV permanent).' },
        { id: 'engineer', name: 'Ingénieur', desc: 'Construisez gratuitement un Rempart sur l’une de vos villes.' }
    ]
};

const PLAYER_COLORS = ['#e74c3c', '#2980b9', '#f39c12', '#16a085'];
const SVG_NS = 'http://www.w3.org/2000/svg';

class ColonistKnightsGame {
    constructor() {
        this.players = new Array();
        this.currentTurn = 0;
        this.vpTarget = 13;
        this.barbarianPos = 0;
        this.hexes = new Array();
        this.vertices = new Array();
        this.edges = new Array();
        this.ports = new Array();
        this.buildMode = null;
        this.diceRolled = false;
        this.setupPhase = true;
        this.setupStep = 0;
        this.discardTarget = 0;
        this.discardPool = {};
        this.metropolisOwners = { trade: null, politics: null, science: null };
        this.defenderOfCatanId = null;
        this.firstBarbarianAttackHappened = false;
        this.movingRobber = false;
    }

    init(playerCount, vpTarget, aiDiff, humanCount = 1, playerNames = []) {
        this.vpTarget = parseInt(vpTarget, 10);
        this.aiDifficulty = aiDiff;
        this.players = new Array();
        this.currentTurn = 0;
        this.barbarianPos = 0;
        this.setupPhase = true;
        this.setupStep = 0;
        this.setupOrder = [...Array(playerCount).keys(), ...[...Array(playerCount).keys()].reverse()];
        this.setupIndex = 0;
        this.diceRolled = false;
        this.metropolisOwners = { trade: null, politics: null, science: null };
        this.defenderOfCatanId = null;
        this.firstBarbarianAttackHappened = false;
        this.movingRobber = false;

        for (let i = 0; i < playerCount; i++) {
            this.players.push({
                id: i,
                name: i < humanCount ? (playerNames[i] || (i === 0 ? 'Vous' : `Joueur ${i + 1}`)) : `Bot ${i - humanCount + 1}`,
                isAI: i >= humanCount,
                color: PLAYER_COLORS[i],
                vp: 0,
                resources: { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 },
                commodities: { cloth: 0, coin: 0, paper: 0 },
                improvements: { trade: 0, politics: 0, science: 0 },
                progressCards: new Array(),
                knights: new Array()
            });
        }

        this.generateBoard();
        this.renderBoard();
        this.setBuildMode('settlement');
        this.updateUI();
        this.log("Phase de placement : chaque joueur place ses colonies, villes et routes à tour de rôle.");
        if (this.players[0].isAI) this.placeBotSetup(this.players[0]);
    }

    generateBoard() {
        const rows = Array.of(3, 4, 5, 4, 3);
        const terrainPool = [
            'wood', 'wood', 'wood', 'wood',
            'sheep', 'sheep', 'sheep', 'sheep',
            'wheat', 'wheat', 'wheat', 'wheat',
            'brick', 'brick', 'brick',
            'ore', 'ore', 'ore',
            'desert'
        ].sort(() => Math.random() - 0.5);

        const tokens = Array.of(5, 2, 6, 3, 8, 10, 9, 12, 11, 4, 8, 10, 9, 4, 5, 6, 3, 11);
        let tokenIdx = 0;
        let hexIdx = 0;
        const size = 54;
        const w = Math.sqrt(3) * size;
        const h = 2 * size;

        this.hexes = new Array();
        const vertexMap = new Map();
        const edgeMap = new Map();

        rows.forEach((cols, r) => {
            const y = 115 + r * (h * 0.75);
            const startX = 410 - ((cols - 1) * w) / 2;

            for (let c = 0; c < cols; c++) {
                const x = startX + c * w;
                const tType = terrainPool[hexIdx++];
                const tInfo = TERRAINS.find(t => t.type === tType);
                const number = tType === 'desert' ? null : tokens[tokenIdx++];
                const hexVertices = new Array();

                for (let i = 0; i < 6; i++) {
                    const angle = (Math.PI / 180) * (60 * i - 30);
                    const vx = Math.round(x + size * Math.cos(angle));
                    const vy = Math.round(y + size * Math.sin(angle));
                    const vKey = `${vx},${vy}`;

                    if (!vertexMap.has(vKey)) {
                        vertexMap.set(vKey, { id: vertexMap.size, x: vx, y: vy, building: null, knight: null });
                    }
                    hexVertices.push(vertexMap.get(vKey));
                }

                for (let i = 0; i < 6; i++) {
                    const v1 = hexVertices[i];
                    const v2 = hexVertices[(i + 1) % 6];
                    const eKey = v1.id < v2.id ? `${v1.id}-${v2.id}` : `${v2.id}-${v1.id}`;

                    if (!edgeMap.has(eKey)) {
                        edgeMap.set(eKey, { id: edgeMap.size, v1, v2, owner: null, hexCount: 0 });
                    }
                    edgeMap.get(eKey).hexCount += 1;
                }

                this.hexes.push({
                    x, y, size, terrain: tInfo, number,
                    robber: tType === 'desert',
                    vertices: hexVertices
                });
            }
        });

        this.vertices = Array.from(vertexMap.values());
        this.edges = Array.from(edgeMap.values());

        const coastalEdges = this.edges.filter(e => e.hexCount === 1);
        const shuffledPorts = [...PORT_TYPES].sort(() => Math.random() - 0.5);
        this.ports = new Array();
        const step = Math.floor(coastalEdges.length / shuffledPorts.length);

        shuffledPorts.forEach((pInfo, idx) => {
            const edge = coastalEdges[(idx * step) % coastalEdges.length];
            const midX = (edge.v1.x + edge.v2.x) / 2;
            const midY = (edge.v1.y + edge.v2.y) / 2;
            const dx = midX - 410;
            const dy = midY - 330;
            const dist = Math.hypot(dx, dy) || 1;

            this.ports.push({
                edge, v1: edge.v1, v2: edge.v2,
                x: midX + (dx / dist) * 28,
                y: midY + (dy / dist) * 28,
                ...pInfo
            });
        });
    }
     canPlaceRoadAt(edge, playerId) {
        if (edge.owner !== null) return false;
        const endpoints = Array.of(edge.v1, edge.v2);
        return endpoints.some(v => {
            if (v.building && v.building.owner === playerId) return true;
            if (v.building && v.building.owner !== playerId) return false;
            return this.edges.some(adj => adj !== edge && adj.owner === playerId && (adj.v1 === v || adj.v2 === v));
        });
    }

    canPlaceKnightAt(vertex, playerId) {
        if (vertex.building || vertex.knight) return false;
        return this.edges.some(e => e.owner === playerId && (e.v1 === vertex || e.v2 === vertex));
    }

    canPlaceSettlementAt(vertex, playerId) {
        if (vertex.building || vertex.knight) return false;
        const adjacentVertices = this.edges
            .filter(e => e.v1 === vertex || e.v2 === vertex)
            .map(e => (e.v1 === vertex ? e.v2 : e.v1));

        if (adjacentVertices.some(av => av.building !== null)) return false;
        if (!this.setupPhase) {
            return this.edges.some(e => e.owner === playerId && (e.v1 === vertex || e.v2 === vertex));
        }
        return true;
    }

    getBankTradeRate(playerId, cardKey) {
        const playerPorts = this.ports.filter(port =>
            (port.v1.building && port.v1.building.owner === playerId) ||
            (port.v2.building && port.v2.building.owner === playerId)
        );
        if (playerPorts.some(p => p.type === '2:1' && p.res === cardKey)) return 2;
        if (playerPorts.some(p => p.type === '3:1')) return 3;
        return 4;
    }

    renderBoard() {
        const svg = document.getElementById('hex-board');
        svg.innerHTML = '';

        this.ports.forEach(port => {
            Array.of(port.v1, port.v2).forEach(v => {
                const pLine = document.createElementNS(SVG_NS, 'line');
                pLine.setAttribute('x1', v.x);
                pLine.setAttribute('y1', v.y);
                pLine.setAttribute('x2', port.x);
                pLine.setAttribute('y2', port.y);
                pLine.setAttribute('stroke', '#fdfbf7');
                pLine.setAttribute('stroke-width', 2);
                pLine.setAttribute('stroke-dasharray', '3,3');
                svg.appendChild(pLine);
            });

            const badge = document.createElementNS(SVG_NS, 'rect');
            badge.setAttribute('x', port.x - 22);
            badge.setAttribute('y', port.y - 10);
            badge.setAttribute('width', 44);
            badge.setAttribute('height', 20);
            badge.setAttribute('rx', 10);
            badge.setAttribute('fill', '#fdfbf7');
            badge.setAttribute('stroke', '#2c3e50');
            badge.setAttribute('stroke-width', 1.5);
            svg.appendChild(badge);

            const pTxt = document.createElementNS(SVG_NS, 'text');
            pTxt.setAttribute('x', port.x);
            pTxt.setAttribute('y', port.y + 4);
            pTxt.setAttribute('text-anchor', 'middle');
            pTxt.setAttribute('font-size', '10px');
            pTxt.setAttribute('font-weight', '900');
            pTxt.setAttribute('fill', '#2c3e50');
            pTxt.textContent = port.label;
            svg.appendChild(pTxt);
        });

        this.hexes.forEach(hex => {
            const pts = hex.vertices.map(v => `${v.x},${v.y}`).join(' ');
            const poly = document.createElementNS(SVG_NS, 'polygon');
            poly.setAttribute('points', pts);
            poly.setAttribute('fill', hex.terrain.color);
            poly.setAttribute('class', 'hex-tile');
            if (this.movingRobber && !hex.robber) {
                poly.classList.add('robber-target');
                poly.onclick = () => this.handleHexClick(hex);
            }
            svg.appendChild(poly);

            if (hex.number) {
                const circle = document.createElementNS(SVG_NS, 'circle');
                circle.setAttribute('cx', hex.x);
                circle.setAttribute('cy', hex.y);
                circle.setAttribute('r', 17);
                circle.setAttribute('fill', '#fdfbf7');
                circle.setAttribute('stroke', '#d8cfc0');
                circle.setAttribute('stroke-width', 2);
                svg.appendChild(circle);

                const text = document.createElementNS(SVG_NS, 'text');
                text.setAttribute('x', hex.x);
                text.setAttribute('y', hex.y + 5);
                text.setAttribute('text-anchor', 'middle');
                text.setAttribute('font-weight', '900');
                text.setAttribute('font-size', '14px');
                text.setAttribute('fill', (hex.number === 6 || hex.number === 8) ? '#c0392b' : '#2c3e50');
                text.textContent = hex.number;
                svg.appendChild(text);
            }

            if (hex.robber) {
                const robber = document.createElementNS(SVG_NS, 'text');
                robber.setAttribute('x', hex.x);
                robber.setAttribute('y', hex.number ? hex.y - 16 : hex.y + 7);
                robber.setAttribute('text-anchor', 'middle');
                robber.setAttribute('font-size', '22px');
                robber.textContent = '🦹';
                svg.appendChild(robber);
            }
        });

        this.edges.forEach(edge => {
            const line = document.createElementNS(SVG_NS, 'line');
            line.setAttribute('x1', edge.v1.x);
            line.setAttribute('y1', edge.v1.y);
            line.setAttribute('x2', edge.v2.x);
            line.setAttribute('y2', edge.v2.y);

            if (edge.owner !== null) {
                line.setAttribute('stroke', this.players[edge.owner].color);
                line.setAttribute('stroke-width', 8);
                line.setAttribute('stroke-linecap', 'round');
            } else if (this.buildMode === 'road' && this.canPlaceRoadAt(edge, this.currentTurn)) {
                line.setAttribute('class', 'edge-spot');
                line.onclick = () => this.handleEdgeClick(edge);
            }
            svg.appendChild(line);
        });

        this.vertices.forEach(v => {
            if (v.building) {
                const pColor = this.players[v.building.owner].color;
                if (v.building.wall) {
                    const wall = document.createElementNS(SVG_NS, 'rect');
                    wall.setAttribute('x', v.x - 15);
                    wall.setAttribute('y', v.y - 15);
                    wall.setAttribute('width', 30);
                    wall.setAttribute('height', 30);
                    wall.setAttribute('rx', 4);
                    wall.setAttribute('fill', 'none');
                    wall.setAttribute('stroke', '#ffffff');
                    wall.setAttribute('stroke-width', 3);
                    svg.appendChild(wall);
                }

                if (v.building.type === 'settlement') {
                    const house = document.createElementNS(SVG_NS, 'polygon');
                    const pts = `${v.x},${v.y-11} ${v.x+10},${v.y-2} ${v.x+10},${v.y+10} ${v.x-10},${v.y+10} ${v.x-10},${v.y-2}`;
                    house.setAttribute('points', pts);
                    house.setAttribute('fill', pColor);
                    house.setAttribute('stroke', '#ffffff');
                    house.setAttribute('stroke-width', 2);
                    house.style.cursor = 'pointer';
                    house.onclick = () => this.handleVertexClick(v);
                    svg.appendChild(house);
                } else {
                    const city = document.createElementNS(SVG_NS, 'polygon');
                    const pts = `${v.x-12},${v.y+11} ${v.x-12},${v.y-4} ${v.x-4},${v.y-12} ${v.x+4},${v.y-4} ${v.x+12},${v.y-4} ${v.x+12},${v.y+11}`;
                    city.setAttribute('points', pts);
                    city.setAttribute('fill', pColor);
                    city.setAttribute('stroke', v.building.metropolis ? '#f1c40f' : '#ffffff');
                    city.setAttribute('stroke-width', v.building.metropolis ? 3.5 : 2.5);
                    city.style.cursor = 'pointer';
                    city.onclick = () => this.handleVertexClick(v);
                    svg.appendChild(city);

                    if (v.building.metropolis) {
                        const crown = document.createElementNS(SVG_NS, 'text');
                        crown.setAttribute('x', v.x);
                        crown.setAttribute('y', v.y - 14);
                        crown.setAttribute('text-anchor', 'middle');
                        crown.setAttribute('font-size', '14px');
                        crown.textContent = '👑';
                        svg.appendChild(crown);
                    }
                }
            } else if (v.knight) {
                const pColor = this.players[v.knight.owner].color;
                const g = document.createElementNS(SVG_NS, 'g');
                g.setAttribute('class', 'knight-piece');
                g.onclick = () => this.handleVertexClick(v);

                if (v.knight.active) {
                    const halo = document.createElementNS(SVG_NS, 'circle');
                    halo.setAttribute('cx', v.x);
                    halo.setAttribute('cy', v.y);
                    halo.setAttribute('r', 17);
                    halo.setAttribute('fill', 'rgba(241, 196, 15, 0.45)');
                    halo.setAttribute('stroke', '#f1c40f');
                    halo.setAttribute('stroke-width', 2);
                    g.appendChild(halo);
                }

                const circle = document.createElementNS(SVG_NS, 'circle');
                circle.setAttribute('cx', v.x);
                circle.setAttribute('cy', v.y);
                circle.setAttribute('r', 13);
                circle.setAttribute('fill', pColor);
                circle.setAttribute('stroke', v.knight.active ? '#f1c40f' : '#2c3e50');
                circle.setAttribute('stroke-width', v.knight.active ? 3 : 2);
                   circle.setAttribute('opacity', v.knight.active ? '1' : '0.75');
                g.appendChild(circle);

                const txt = document.createElementNS(SVG_NS, 'text');
                txt.setAttribute('x', v.x);
                txt.setAttribute('y', v.y + 4);
                txt.setAttribute('text-anchor', 'middle');
                txt.setAttribute('fill', 'white');
                txt.setAttribute('font-size', '11px');
                txt.setAttribute('font-weight', '900');
                txt.textContent = `⚔️${v.knight.level}`;
                g.appendChild(txt);

                if (!v.knight.active) {
                    const sleep = document.createElementNS(SVG_NS, 'text');
                    sleep.setAttribute('x', v.x + 11);
                    sleep.setAttribute('y', v.y - 9);
                    sleep.setAttribute('font-size', '10px');
                    sleep.textContent = '💤';
                    g.appendChild(sleep);
                }
                svg.appendChild(g);
            } else {
                let isValidSpot = false;
                if (this.buildMode === 'settlement') isValidSpot = this.canPlaceSettlementAt(v, this.currentTurn);
                else if (this.buildMode === 'knight') isValidSpot = this.canPlaceKnightAt(v, this.currentTurn);

                if (isValidSpot) {
                    const dot = document.createElementNS(SVG_NS, 'circle');
                    dot.setAttribute('cx', v.x);
                    dot.setAttribute('cy', v.y);
                    dot.setAttribute('r', 7);
                    dot.setAttribute('class', 'vertex-spot');
                    dot.onclick = () => this.handleVertexClick(v);
                    svg.appendChild(dot);
                }
            }
        });
    }
     handleVertexClick(v) {
        const p = this.players[this.currentTurn];
        if (p.isAI || this.movingRobber) return;

        if (this.setupPhase) {
            if (this.buildMode === 'settlement' && this.canPlaceSettlementAt(v, p.id)) {
                const isSecondPlacement = this.setupIndex >= this.players.length;
                v.building = { type: isSecondPlacement ? 'city' : 'settlement', owner: p.id, wall: false, metropolis: null };
                p.vp += (isSecondPlacement ? 2 : 1);
                if (isSecondPlacement) this.grantStartingResources(p, v);
                this.setBuildMode('road');
                this.log(`${p.name} pose sa ${isSecondPlacement ? 'Ville' : 'Colonie'}. Placez une route adjacente.`);
                this.renderBoard();
                this.updateUI();
            }
            return;
        }

        if (!this.diceRolled) return this.log("⚠️ Lancez d'abord les dés avant d'agir !");

        if (!this.buildMode && v.knight && v.knight.owner === p.id && !v.knight.active) {
            if (this.pay(p, { wheat: 1 })) {
                v.knight.active = true;
                this.log("⚡ Chevalier activé grâce à 1 Blé !");
                this.renderBoard();
                this.updateUI();
            }
            return;
        }

        if (this.buildMode === 'settlement') {
            if (!this.canPlaceSettlementAt(v, p.id)) return this.log("⚠️ Doit être relié à une de vos routes et à distance d'un bâtiment.");
            if (!this.pay(p, { wood: 1, brick: 1, sheep: 1, wheat: 1 })) return;
            v.building = { type: 'settlement', owner: p.id, wall: false, metropolis: null };
            p.vp += 1;
            this.log("🏠 Colonie construite (+1 PV).");
        } else if (this.buildMode === 'city') {
            if (!v.building || v.building.owner !== p.id || v.building.type !== 'settlement') return this.log("Cliquez sur une de vos Colonies.");
            if (!this.pay(p, { wheat: 2, ore: 3 })) return;
            v.building.type = 'city';
            p.vp += 1;
            this.log("🏙️ Colonie améliorée en Ville (+1 PV) !");
        } else if (this.buildMode === 'wall') {
            if (!v.building || v.building.owner !== p.id || v.building.type !== 'city' || v.building.wall) return this.log("Cliquez sur une de vos Villes sans rempart.");
            if (!this.pay(p, { brick: 2 })) return;
            v.building.wall = true;
            this.log("🧱 Rempart construit (+2 limite de cartes contre le 7).");
        } else if (this.buildMode === 'knight') {
            if (!this.canPlaceKnightAt(v, p.id)) return this.log("⚠️ Le chevalier doit être recruté sur une intersection libre reliée à une de vos routes.");
            if (!this.pay(p, { sheep: 1, ore: 1 })) return;
            const k = { level: 1, active: false, owner: p.id };
            v.knight = k;
            p.knights.push(k);
            this.log("⚔️ Chevalier recruté sur votre réseau routier (inactif 💤).");
        } else if (this.buildMode === 'activate') {
            if (!v.knight || v.knight.owner !== p.id) return this.log("Cliquez sur un de vos chevaliers.");
            if (v.knight.active) return this.log("Ce chevalier est déjà actif !");
            if (!this.pay(p, { wheat: 1 })) return;
            v.knight.active = true;
            this.log("⚡ Chevalier activé (1 Blé) !");
        } else if (this.buildMode === 'promote') {
            if (!v.knight || v.knight.owner !== p.id || v.knight.level >= 3) return this.log("Sélectionnez un chevalier de niveau 1 ou 2.");
            if (v.knight.level === 2 && p.improvements.politics < 3) return this.log("⚠️ Requiert Politique Niveau 3 pour passer au niveau 3 !");
            if (!this.pay(p, { sheep: 1, ore: 1 })) return;
            v.knight.level += 1;
            this.log(`⬆️ Chevalier promu au niveau ${v.knight.level} !`);
        }

        this.setBuildMode(null);
        this.renderBoard();
        this.updateUI();
        this.checkWin();
    }

    handleEdgeClick(edge) {
        const p = this.players[this.currentTurn];
        if (p.isAI || this.movingRobber || !this.canPlaceRoadAt(edge, p.id)) return;

        if (this.setupPhase && this.buildMode === 'road') {
            edge.owner = p.id;
            this.setBuildMode(null);
            this.advanceSetup();
            this.renderBoard();
            this.updateUI();
            return;
        }

        if (!this.diceRolled) return this.log("⚠️ Lancez d'abord les dés !");

        if (this.buildMode === 'road') {
            if (!this.pay(p, { wood: 1, brick: 1 })) return;
            edge.owner = p.id;
            this.setBuildMode(null);
            this.log("🛣️ Route construite.");
            this.renderBoard();
            this.updateUI();
        }
    }

    advanceSetup() {
        this.setupIndex += 1;
        if (this.setupIndex >= this.setupOrder.length) {
            this.setupPhase = false;
            this.currentTurn = 0;
            this.setBuildMode(null);
            this.log("Placement terminé ! Le premier joueur peut lancer les dés.");
            this.updateUI();
            return;
        }

        this.currentTurn = this.setupOrder[this.setupIndex];
        const player = this.players[this.currentTurn];
        if (player.isAI) {
            this.placeBotSetup(player);
            return;
        }
        this.setBuildMode('settlement');
        this.log(`${player.name} : placez votre ${this.setupIndex >= this.players.length ? 'deuxième ville' : 'colonie'} de départ.`);
        this.renderBoard();
        this.updateUI();
    }

    grantStartingResources(player, vertex) {
        // La deuxième implantation est une ville : elle rapporte une ressource
        // de base par tuile productive adjacente. Les marchandises de métropole
        // (drap, pièce, papier) ne sont jamais distribuées au placement.
        const baseResources = new Set(['wood', 'brick', 'sheep', 'wheat', 'ore']);
        const gains = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };

        this.hexes.forEach(hex => {
            if (hex.vertices.includes(vertex) && hex.terrain && baseResources.has(hex.terrain.type)) {
                gains[hex.terrain.type] += 1;
            }
        });

        Object.keys(gains).forEach(resource => {
            player.resources[resource] += gains[resource];
        });

        const labels = Object.entries(gains)
            .filter(([, count]) => count > 0)
            .map(([resource, count]) => `${count} ${CARD_LABELS[resource]}`);
        this.log(labels.length
            ? `🎁 ${player.name} reçoit ses ressources de départ : ${labels.join(', ')}.`
            : `🎁 ${player.name} ne reçoit aucune ressource : sa ville est adjacente uniquement au désert.`);
    }

    placeBotSetup(bot) {
        const valid = this.vertices.filter(v => this.canPlaceSettlementAt(v, bot.id));
        if (!valid.length) return;
        const chosen = valid[Math.floor(Math.random() * valid.length)];
        const isSecondPlacement = this.setupIndex >= this.players.length;
        chosen.building = { type: isSecondPlacement ? 'city' : 'settlement', owner: bot.id, wall: false, metropolis: null };
        bot.vp += isSecondPlacement ? 2 : 1;
        if (isSecondPlacement) this.grantStartingResources(bot, chosen);
        const adjacent = this.edges.filter(e => (e.v1 === chosen || e.v2 === chosen) && e.owner === null);
        if (adjacent.length) adjacent[Math.floor(Math.random() * adjacent.length)].owner = bot.id;
        this.log(`🤖 ${bot.name} place sa ${isSecondPlacement ? 'ville' : 'colonie'} et une route.`);
        this.advanceSetup();
    }

    rollDice() {
        if (this.setupPhase || this.diceRolled) return;
        const red = Math.floor(Math.random() * 6) + 1;
        const yellow = Math.floor(Math.random() * 6) + 1;
        const events = Array.of('🏴‍☠️', '🏴‍☠️', '🏴‍☠️', '💰', '👑', '🔬');
        const eventDie = events[Math.floor(Math.random() * 6)];
        const sum = red + yellow;

        document.getElementById('die-red').textContent = red;
        document.getElementById('die-yellow').textContent = yellow;
        document.getElementById('die-event').textContent = eventDie;

        this.diceRolled = true;
        document.getElementById('roll-btn').disabled = true;
        document.getElementById('end-turn-btn').disabled = false;

        const roller = this.players[this.currentTurn];
        this.log(`🎲 ${roller.name} lance : ${sum} (Dé Rouge: ${red}) | Événement : ${eventDie}`);

        if (eventDie === '🏴‍☠️') {
            this.barbarianPos++;
            this.log(`🏴‍☠️ Les barbares avancent (${this.barbarianPos}/7).`);
            if (this.barbarianPos >= 7) {
                this.resolveBarbarianAttack();
                this.barbarianPos = 0;
            }
        } else {
            this.resolveProgressDie(eventDie, red);
        }

        if (sum === 7) {
            this.handleSevenRolled();
        } else {
            this.produceResources(sum);
        }

        this.updateUI();
        this.checkWin();
    } 
    resolveProgressDie(icon, redDie) {
        const domain = icon === '💰' ? 'trade' : (icon === '👑' ? 'politics' : 'science');
        const deck = PROGRESS_DECKS[domain];

        this.players.forEach(p => {
            const lvl = p.improvements[domain];
            if (lvl > 0 && redDie <= lvl + 1) {
                if (p.progressCards.length >= 4) {
                    this.log(`📜 ${p.name} a déjà 4 cartes Progrès en main (limite atteinte).`);
                    return;
                }
                const template = deck[Math.floor(Math.random() * deck.length)];
                const drawnCard = { ...template, domain, uid: Date.now() + Math.random() };

                if (drawnCard.id === 'constitution' || drawnCard.id === 'printer') {
                    p.vp += 1;
                    this.log(`📜 ${p.name} pioche "${drawnCard.name}" (${domain}) et gagne immédiatement +1 PV !`);
                } else {
                    p.progressCards.push(drawnCard);
                    this.log(`📜 ${p.name} pioche une carte Progrès (${domain}) : "${drawnCard.name}".`);
                }
            }
        });
    }

    openProgressModal() {
        const me = this.players[this.currentTurn];
        const list = document.getElementById('progress-cards-list');
        list.innerHTML = '';

        if (me.progressCards.length === 0) {
            const p = document.createElement('p');
            p.style.color = '#7f8c8d';
            p.style.fontSize = '0.9rem';
            p.textContent = "Vous n'avez aucune carte Progrès jouable en main.";
            list.appendChild(p);
        } else {
            me.progressCards.forEach((c, idx) => {
                const item = document.createElement('div');
                item.className = `prog-item ${c.domain}`;

                const info = document.createElement('div');
                info.className = 'prog-info';
                const title = document.createElement('h4');
                title.textContent = c.name;
                const desc = document.createElement('p');
                desc.textContent = c.desc;
                info.appendChild(title);
                info.appendChild(desc);

                const btn = document.createElement('button');
                btn.className = 'btn-use-prog';
                btn.textContent = 'Jouer';
                btn.onclick = () => this.playProgressCard(idx);

                item.appendChild(info);
                item.appendChild(btn);
                list.appendChild(item);
            });
        }
        document.getElementById('progress-modal').classList.remove('hidden');
    }

    playProgressCard(cardIndex) {
        if (this.setupPhase || !this.diceRolled || this.players[this.currentTurn].isAI) {
            return this.log("⚠️ Vous ne pouvez jouer une carte Progrès que pendant votre tour après avoir lancé les dés.");
        }
        const me = this.players[this.currentTurn];
        const card = me.progressCards[cardIndex];
        if (!card) return;

        me.progressCards.splice(cardIndex, 1);
        document.getElementById('progress-modal').classList.add('hidden');

        if (card.id === 'monopoly') {
            const resKeys = Array.of('wood', 'brick', 'sheep', 'wheat', 'ore');
            const bestRes = resKeys.sort((a, b) => me.resources[a] - me.resources[b]).at(0);
            let stolen = 0;
            this.players.filter(bot => bot.id !== me.id).forEach(bot => {
                if (bot.resources[bestRes] > 0) {
                    const take = Math.min(2, bot.resources[bestRes]);
                    bot.resources[bestRes] -= take;
                    stolen += take;
                }
            });
            me.resources[bestRes] += stolen;
            this.log(`💰 Monopole joué : vous récupérez ${stolen} ${CARD_LABELS[bestRes]} aux adversaires !`);
        } else if (card.id === 'merchant_fleet') {
            const resKeys = Array.of('wood', 'brick', 'sheep', 'wheat', 'ore');
            const mostOwned = resKeys.sort((a, b) => me.resources[b] - me.resources[a]).at(0);
            if (me.resources[mostOwned] > 0) {
                me.resources[mostOwned] -= 1;
                me.resources.wheat += 1;
                me.resources.ore += 1;
                this.log(`⛵ Flotte Marchande : -1 ${CARD_LABELS[mostOwned]} échangé contre +1 Blé et +1 Minerai !`);
            } else {
                me.resources.wood += 2;
                this.log("⛵ Flotte Marchande : vous recevez +2 Bois.");
            }
        } else if (card.id === 'commercial_harbor') {
            me.commodities.cloth += 1;
            me.commodities.coin += 1;
            me.commodities.paper += 1;
            this.log("⚓ Port Commercial : vous recevez +1 Drap, +1 Pièce et +1 Papier !");
        } else if (card.id === 'warlord') {
            me.knights.forEach(k => k.active = true);
            this.log("👑 Seigneur de Guerre : tous vos chevaliers sont activés gratuitement !");
        } else if (card.id === 'diplomat') {
            const freeEdge = this.edges.find(e => this.canPlaceRoadAt(e, me.id));
            if (freeEdge) {
                freeEdge.owner = me.id;
                this.log("🛣️ Diplomate : une route gratuite a été ajoutée à votre réseau !");
            } else {
                me.resources.wood += 1;
                me.resources.brick += 1;
                this.log("🛣️ Diplomate : vous recevez +1 Bois et +1 Argile.");
            }
        } else if (card.id === 'alchemist') {
            me.resources.wheat += 1;
            me.resources.ore += 1;
            me.commodities.paper += 1;
            this.log("🧪 Alchimiste : vous recevez +1 Blé, +1 Minerai et +1 Papier !");
        } else if (card.id === 'engineer') {
            const cityNoWall = this.vertices.find(v => v.building && v.building.owner === me.id && v.building.type === 'city' && !v.building.wall);
            if (cityNoWall) {
                cityNoWall.building.wall = true;
                this.log("🧱 Ingénieur : un Rempart gratuit a été construit sous votre ville !");
            } else {
                me.resources.brick += 2;
                this.log("🧱 Ingénieur : aucune ville sans rempart, vous recevez +2 Argile.");
            }
        }

        this.renderBoard();
        this.updateUI();
        this.checkWin();
    }

    getHandLimit(player) {
        const walls = this.vertices.filter(v => v.building && v.building.owner === player.id && v.building.wall).length;
        return 7 + (walls * 2);
    }

    getTotalCards(player) {
        const res = Object.values(player.resources).reduce((a, b) => a + b, 0);
        const com = Object.values(player.commodities).reduce((a, b) => a + b, 0);
        return res + com;
    }

    handleSevenRolled() {
        this.log("🦹 Un 7 est sorti ! Vérification des mains (> 7 cartes)...");
        this.players.forEach(p => {
            const total = this.getTotalCards(p);
            const limit = this.getHandLimit(p);
            if (total > limit) {
                const toDiscard = Math.floor(total / 2);
                if (p.isAI || p.id !== this.currentTurn) {
                    this.discardRandomCards(p, toDiscard);
                    this.log(`🦹 ${p.name} défausse ${toDiscard} carte(s) à cause du 7.`);
                } else {
                    this.openDiscardModal(toDiscard);
                }
            }
        });

        if (!this.firstBarbarianAttackHappened) {
            this.log("🛡️ Règle V&C : Le Voleur reste bloqué tant que la 1ère attaque des barbares n'a pas eu lieu !");
            return;
        }

        const roller = this.players[this.currentTurn];
        if (roller.isAI) {
            const targetHex = this.hexes.find(h => !h.robber && h.vertices.some(v => v.building && v.building.owner !== roller.id))
                || this.hexes.find(h => !h.robber);
            if (targetHex) {
                this.moveRobberTo(targetHex, roller);
            }
        } else {
            this.movingRobber = true;
            document.getElementById('end-turn-btn').disabled = true;
            this.log("🦹 Cliquez sur une tuile du plateau pour déplacer le Voleur !");
            this.renderBoard();
        }
    }

    handleHexClick(hex) {
        if (!this.movingRobber || hex.robber) return;
        this.movingRobber = false;
        document.getElementById('end-turn-btn').disabled = false;
        this.moveRobberTo(hex, this.players[this.currentTurn]);
        this.renderBoard();
        this.updateUI();
    }

    moveRobberTo(targetHex, thief) {
        this.hexes.forEach(h => h.robber = false);
        targetHex.robber = true;
        this.log(`🦹 ${thief.name} déplace le Voleur sur une tuile ${targetHex.terrain.label}.`);

        const victimIds = Array.from(new Set(
            targetHex.vertices
                .filter(v => v.building && v.building.owner !== thief.id)
                .map(v => v.building.owner)
        ));

        if (victimIds.length > 0) {
            const victim = this.players[victimIds[Math.floor(Math.random() * victimIds.length)]];
            const pool = new Array();
            for (let r in victim.resources) {
                for (let c = 0; c < victim.resources[r]; c++) pool.push({ cat: 'resources', key: r });
            }
            for (let m in victim.commodities) {
                for (let c = 0; c < victim.commodities[m]; c++) pool.push({ cat: 'commodities', key: m });
            }

            if (pool.length > 0) {
                const stolen = pool[Math.floor(Math.random() * pool.length)];
                victim[stolen.cat][stolen.key] -= 1;
                thief[stolen.cat][stolen.key] += 1;
                if (!thief.isAI) {
                    this.log(`🤏 Vous volez 1 ${CARD_LABELS[stolen.key]} à ${victim.name} !`);
                } else if (!victim.isAI) {
                    this.log(`🤏 ${thief.name} vous vole 1 ${CARD_LABELS[stolen.key]} !`);
                } else {
                    this.log(`🤏 ${thief.name} vole 1 carte à ${victim.name}.`);
                }
            }
        }
    }

    discardRandomCards(player, count) {
        for (let i = 0; i < count; i++) {
            const available = new Array();
            for (let r in player.resources) {
                for (let c = 0; c < player.resources[r]; c++) available.push({ cat: 'resources', key: r });
            }
            for (let m in player.commodities) {
                for (let c = 0; c < player.commodities[m]; c++) available.push({ cat: 'commodities', key: m });
            }
            if (available.length > 0) {
                const pick = available[Math.floor(Math.random() * available.length)];
                player[pick.cat][pick.key]--;
            }
        }
    }

    openDiscardModal(targetCount) {
        const me = this.players[this.currentTurn];
        this.discardTarget = targetCount;
        this.discardPool = {};
        const container = document.getElementById('discard-selection');
        container.innerHTML = '';
        document.getElementById('discard-instruction').textContent =
            `Vous avez trop de cartes ! Sélectionnez exactement ${targetCount} carte(s) à défausser :`;

        const allKeys = [
            ...Object.keys(me.resources).map(k => ({ cat: 'resources', key: k, count: me.resources[k] })),
            ...Object.keys(me.commodities).map(k => ({ cat: 'commodities', key: k, count: me.commodities[k] }))
        ].filter(item => item.count > 0);

        allKeys.forEach(item => {
            this.discardPool[item.key] = { cat: item.cat, selected: 0, max: item.count };
            const div = document.createElement('div');
            div.className = 'discard-item';

            const label = document.createElement('span');
            label.textContent = `${CARD_LABELS[item.key]} (${item.count})`;

            const controls = document.createElement('div');
            controls.className = 'discard-controls';

            const btnMinus = document.createElement('button');
            btnMinus.textContent = '-';
            btnMinus.onclick = () => this.adjustDiscard(item.key, -1);

            const valSpan = document.createElement('span');
            valSpan.id = `disc-val-${item.key}`;
            valSpan.textContent = '0';

            const btnPlus = document.createElement('button');
            btnPlus.textContent = '+';
            btnPlus.onclick = () => this.adjustDiscard(item.key, 1);

            controls.appendChild(btnMinus);
            controls.appendChild(valSpan);
            controls.appendChild(btnPlus);

            div.appendChild(label);
            div.appendChild(controls);
            container.appendChild(div);
        });

        document.getElementById('confirm-discard-btn').disabled = true;
        document.getElementById('discard-modal').classList.remove('hidden');
    }

    adjustDiscard(key, delta) {
        const entry = this.discardPool[key];
        if (!entry) return;
        const nextVal = entry.selected + delta;
        if (nextVal < 0 || nextVal > entry.max) return;

        const currentTotal = Object.values(this.discardPool).reduce((acc, e) => acc + e.selected, 0);
        if (delta > 0 && currentTotal >= this.discardTarget) return;

        entry.selected = nextVal;
        document.getElementById(`disc-val-${key}`).textContent = nextVal;

        const newTotal = Object.values(this.discardPool).reduce((acc, e) => acc + e.selected, 0);
        document.getElementById('confirm-discard-btn').disabled = (newTotal !== this.discardTarget);
    }

    confirmDiscard() {
        const me = this.players[this.currentTurn];
        for (let key in this.discardPool) {
            const entry = this.discardPool[key];
            if (entry.selected > 0) {
                me[entry.cat][key] -= entry.selected;
            }
        }
        document.getElementById('discard-modal').classList.add('hidden');
        this.log(`🦹 Vous avez défaussé ${this.discardTarget} carte(s).`);
        this.updateUI();
    }

    openTradeModal() {
        if (this.setupPhase || !this.diceRolled || this.players[this.currentTurn].isAI || this.movingRobber) {
            return this.log("⚠️ Vous ne pouvez commercer que pendant votre tour après avoir lancé les dés.");
        }
        const giveSel = document.getElementById('trade-give');
        const recSel = document.getElementById('trade-receive');
        giveSel.innerHTML = '';
        recSel.innerHTML = '';

        Object.keys(CARD_LABELS).forEach(k => {
            const opt1 = document.createElement('option');
            opt1.value = k;
            opt1.textContent = CARD_LABELS[k];
            giveSel.appendChild(opt1);

            const opt2 = document.createElement('option');
            opt2.value = k;
            opt2.textContent = CARD_LABELS[k];
            recSel.appendChild(opt2);
        });

        const activePorts = this.ports.filter(port =>
            (port.v1.building && port.v1.building.owner === this.currentTurn) ||
            (port.v2.building && port.v2.building.owner === this.currentTurn)
        );
        const portNames = [...new Set(activePorts.map(p => p.label))];
        document.getElementById('player-ports-info').textContent =
            portNames.length > 0 ? `Vos ports actifs : ${portNames.join(', ')}` : "Vos ports actifs : Aucun (Banque 4:1)";

        this.updateBankTradeButtonLabel();
        giveSel.onchange = () => this.updateBankTradeButtonLabel();
        document.getElementById('trade-modal').classList.remove('hidden');
    }
updateBankTradeButtonLabel() {
        const giveKey = document.getElementById('trade-give').value;
        const rate = this.getBankTradeRate(0, giveKey);
        document.getElementById('trade-bank-btn').textContent = `Échanger avec la Banque (${rate}:1)`;
    }

    executePlayerTrade() {
        const me = this.players[this.currentTurn];
        const giveKey = document.getElementById('trade-give').value;
        const recKey = document.getElementById('trade-receive').value;
        const giveQty = parseInt(document.getElementById('trade-give-qty').value, 10);
        const recQty = parseInt(document.getElementById('trade-receive-qty').value, 10);

        if (giveKey === recKey) return this.log("⚠️ Choisissez deux cartes différentes.");

        const giveCat = me.resources[giveKey] !== undefined ? 'resources' : 'commodities';
        const recCat = me.resources[recKey] !== undefined ? 'resources' : 'commodities';

        if (me[giveCat][giveKey] < giveQty) {
            return this.log(`❌ Vous n'avez pas ${giveQty} ${CARD_LABELS[giveKey]} en main.`);
        }

        const ratio = giveQty / recQty;
        const acceptThreshold = ratio >= 1 ? 0.25 : (ratio >= 0.5 ? 0.65 : 0.90);
        const partner = this.players.filter(bot => bot.id !== me.id).find(bot =>
            bot[recCat][recKey] >= recQty && Math.random() > acceptThreshold
        );

        if (partner) {
            me[giveCat][giveKey] -= giveQty;
            me[recCat][recKey] += recQty;
            partner[recCat][recKey] -= recQty;
            partner[giveCat][giveKey] += giveQty;
            this.log(`🤝 Échange conclu avec ${partner.name} : -${giveQty} ${CARD_LABELS[giveKey]} contre +${recQty} ${CARD_LABELS[recKey]}.`);
            document.getElementById('trade-modal').classList.add('hidden');
            this.updateUI();
        } else {
            this.log(`❌ Aucun joueur n'a accepté votre offre (${giveQty}:${recQty}).`);
        }
    }

    executeBankTrade() {
        const me = this.players[this.currentTurn];
        const giveKey = document.getElementById('trade-give').value;
        const recKey = document.getElementById('trade-receive').value;
        const rate = this.getBankTradeRate(0, giveKey);

        if (giveKey === recKey) return this.log("⚠️ Choisissez deux cartes différentes.");

        const giveCat = me.resources[giveKey] !== undefined ? 'resources' : 'commodities';
        const recCat = me.resources[recKey] !== undefined ? 'resources' : 'commodities';

        if (me[giveCat][giveKey] < rate) {
            return this.log(`❌ Il faut ${rate} ${CARD_LABELS[giveKey]} pour cet échange maritime (${rate}:1).`);
        }

        me[giveCat][giveKey] -= rate;
        me[recCat][recKey] += 1;
        this.log(`🏦 Échange maritime (${rate}:1) : -${rate} ${CARD_LABELS[giveKey]} contre +1 ${CARD_LABELS[recKey]}.`);
        document.getElementById('trade-modal').classList.add('hidden');
        this.updateUI();
    }

    produceResources(roll) {
        this.hexes.forEach(hex => {
            if (hex.number === roll && !hex.robber) {
                hex.vertices.forEach(v => {
                    if (v.building) {
                        const owner = this.players[v.building.owner];
                        if (v.building.type === 'settlement') {
                            owner.resources[hex.terrain.type] += 1;
                        } else if (v.building.type === 'city') {
                            if (hex.terrain.commodity) {
                                owner.resources[hex.terrain.type] += 1;
                                owner.commodities[hex.terrain.commodity] += 1;
                            } else {
                                owner.resources[hex.terrain.type] += 2;
                            }
                        }
                    }
                });
            }
        });
    }

    resolveBarbarianAttack() {
        this.firstBarbarianAttackHappened = true;
        let totalCities = 0;
        let totalDefense = 0;

        const playerDefense = this.players.map(p => {
            const cities = this.vertices.filter(v => v.building && v.building.owner === p.id && v.building.type === 'city').length;
            const def = p.knights.filter(k => k.active).reduce((acc, k) => acc + k.level, 0);
            totalCities += cities;
            totalDefense += def;
            return { player: p, cities, def };
        });

        this.log(`⚔️ ATTAQUE DES BARBARES ! Défense active : ${totalDefense} vs Villes : ${totalCities}`);

        if (totalDefense >= totalCities) {
            playerDefense.sort((a, b) => b.def - a.def);
            const maxDef = playerDefense.at(0).def;
            const leaders = playerDefense.filter(pd => pd.def === maxDef && maxDef > 0);

            if (leaders.length === 1) {
                const topDefender = leaders.at(0);
                if (this.defenderOfCatanId === null) {
                    this.defenderOfCatanId = topDefender.player.id;
                    topDefender.player.vp += 1;
                    this.log(`🛡️ ${topDefender.player.name} devient Défenseur de Catane (+1 PV) !`);
                } else if (this.defenderOfCatanId === topDefender.player.id) {
                    this.log(`🛡️ ${topDefender.player.name} protège à nouveau Catane et conserve son bonus (+1 PV) !`);
                } else {
                    const prevDefender = this.players[this.defenderOfCatanId];
                    prevDefender.vp -= 1;
                    this.defenderOfCatanId = topDefender.player.id;
                    topDefender.player.vp += 1;
                    this.log(`🛡️ ${topDefender.player.name} surpasse ${prevDefender.name} et récupère le titre de Défenseur de Catane (+1 PV) !`);
                }
            } else if (leaders.length > 1) {
                this.log("🛡️ Égalité en tête de la défense : aucun changement pour le titre de Défenseur de Catane.");
            }
        } else {
            const victims = playerDefense.filter(pd => {
                const vulnerableCities = this.vertices.filter(v =>
                    v.building && v.building.owner === pd.player.id && v.building.type === 'city' && !v.building.metropolis
                );
                return vulnerableCities.length > 0;
            }).sort((a, b) => a.def - b.def);

            if (victims.length > 0) {
                const loser = victims.at(0).player;
                const cityV = this.vertices.find(v =>
                    v.building && v.building.owner === loser.id && v.building.type === 'city' && !v.building.metropolis
                );
                if (cityV) {
                    cityV.building.type = 'settlement';
                    cityV.building.wall = false;
                    loser.vp -= 1;
                    this.log(`💥 ${loser.name} perd une ville face aux barbares (-1 PV) !`);
                }
            }
        }

        this.players.forEach(p => p.knights.forEach(k => k.active = false));
        this.renderBoard();
    }
  upgradeCity(domain) {
        const p = this.players[this.currentTurn];
        if (!this.diceRolled || this.movingRobber) return this.log("⚠️ Action impossible pour le moment !");
        const playerCities = this.vertices.filter(v => v.building && v.building.owner === p.id && v.building.type === 'city');
        if (playerCities.length === 0) return this.log("⚠️ Vous devez posséder au moins une ville !");

        const comMap = { trade: 'cloth', politics: 'coin', science: 'paper' };
        const comNeeded = comMap[domain];
        const nextLevel = p.improvements[domain] + 1;

        if (nextLevel > 5) return this.log("Niveau maximum atteint !");
        if (p.commodities[comNeeded] < nextLevel) {
            return this.log(`⚠️ Il vous faut ${nextLevel} ${CARD_LABELS[comNeeded]} pour cette amélioration.`);
        }

        const currentMetroOwner = this.metropolisOwners[domain];

        if (nextLevel === 4 && currentMetroOwner === null) {
            const availableCity = playerCities.find(c => !c.building.metropolis);
            if (!availableCity) {
                return this.log("⚠️ Vous devez posséder une ville libre (sans métropole) pour fonder la Métropole !");
            }
            availableCity.building.metropolis = domain;
            this.metropolisOwners[domain] = p.id;
            p.vp += 2;
            this.log(`🏛️ PREMIER AU NIVEAU 4 ! Vous fondez l'unique Métropole (${domain}) (+2 PV) !`);
        } else if (nextLevel === 4 && currentMetroOwner !== null) {
            this.log(`⬆️ Amélioration ${domain} passée au niveau 4 (Métropole déjà détenue par ${this.players[currentMetroOwner].name}).`);
        } else if (nextLevel === 5 && currentMetroOwner !== null && currentMetroOwner !== p.id) {
            const availableCity = playerCities.find(c => !c.building.metropolis);
            if (availableCity) {
                const oldOwner = this.players[currentMetroOwner];
                const oldCity = this.vertices.find(v => v.building && v.building.owner === currentMetroOwner && v.building.metropolis === domain);
                if (oldCity) oldCity.building.metropolis = null;
                oldOwner.vp -= 2;

                availableCity.building.metropolis = domain;
                this.metropolisOwners[domain] = p.id;
                p.vp += 2;
                this.log(`👑 NIVEAU 5 ATTEINT ! Vous ravissez la Métropole (${domain}) à ${oldOwner.name} (+2 PV) !`);
            }
        } else {
            this.log(`⬆️ Amélioration ${domain} passée au niveau ${nextLevel}.`);
        }

        p.commodities[comNeeded] -= nextLevel;
        p.improvements[domain] = nextLevel;
        this.renderBoard();
        this.updateUI();
        this.checkWin();
    }

    setBuildMode(mode) {
        this.buildMode = mode;
        document.querySelectorAll('.build-btn').forEach(b => b.classList.remove('selected'));
        if (mode) {
            const btn = document.getElementById(`btn-${mode}`);
            if (btn) btn.classList.add('selected');
        }
        this.renderBoard();
    }

    pay(player, cost) {
        for (let res in cost) {
            if (player.resources[res] < cost[res]) {
                this.log(`❌ Ressources personnelles insuffisantes (${CARD_LABELS[res]}).`);
                return false;
            }
        }
        for (let res in cost) player.resources[res] -= cost[res];
        return true;
    }

    endTurn() {
        if (this.movingRobber) return;
        this.diceRolled = false;
        this.setBuildMode(null);
        this.currentTurn = (this.currentTurn + 1) % this.players.length;
        this.updateUI();

        if (this.players[this.currentTurn].isAI) {
            document.getElementById('roll-btn').disabled = true;
            document.getElementById('end-turn-btn').disabled = true;
            setTimeout(() => this.playAITurn(), 600);
        } else {
            document.getElementById('roll-btn').disabled = false;
            document.getElementById('end-turn-btn').disabled = true;
            this.log("👉 C'est votre tour ! Lancez les dés.");
        }
    }

    playAITurn() {
        const bot = this.players[this.currentTurn];
        this.rollDice();

        if (bot.progressCards.length > 0) {
            const card = bot.progressCards.shift();
            if (card.id === 'warlord') {
                bot.knights.forEach(k => k.active = true);
            } else {
                bot.resources.wheat += 1;
                bot.resources.ore += 1;
            }
            this.log(`📜 ${bot.name} joue sa carte Progrès "${card.name}".`);
        }

        const domMap = { trade: 'cloth', politics: 'coin', science: 'paper' };
        for (let dom in domMap) {
            const com = domMap[dom];
            const nextLvl = bot.improvements[dom] + 1;
            const botCities = this.vertices.filter(v => v.building && v.building.owner === bot.id && v.building.type === 'city');
            if (botCities.length > 0 && nextLvl <= 5 && bot.commodities[com] >= nextLvl) {
                bot.commodities[com] -= nextLvl;
                bot.improvements[dom] = nextLvl;
                if (nextLvl === 4 && this.metropolisOwners[dom] === null) {
                    const freeCity = botCities.find(c => !c.building.metropolis);
                    if (freeCity) {
                        freeCity.building.metropolis = dom;
                        this.metropolisOwners[dom] = bot.id;
                        bot.vp += 2;
                        this.log(`🏛️ ${bot.name} atteint le niveau 4 en ${dom} en premier et fonde la Métropole (+2 PV) !`);
                    }
                } else {
                    this.log(`🤖 ${bot.name} améliore ${dom} au niveau ${nextLvl}.`);
                }
            }
        }

        if (bot.resources.sheep >= 1 && bot.resources.ore >= 1) {
            const validV = this.vertices.find(v => this.canPlaceKnightAt(v, bot.id));
            if (validV) {
                bot.resources.sheep--;
                bot.resources.ore--;
                const k = { level: 1, active: false, owner: bot.id };
                validV.knight = k;
                bot.knights.push(k);
                this.log(`🤖 ${bot.name} recrute un chevalier sur son réseau.`);
            }
        }

        if (bot.resources.wheat >= 1) {
            const inactiveK = bot.knights.find(k => !k.active);
            if (inactiveK) {
                bot.resources.wheat--;
                inactiveK.active = true;
                this.log(`⚡ ${bot.name} active son chevalier avec 1 Blé.`);
            }
        }

        this.renderBoard();
        this.updateUI();
        this.checkWin();
        setTimeout(() => this.endTurn(), 900);
    }

    checkWin() {
        const winner = this.players.find(p => p.vp >= this.vpTarget);
        if (winner) {
            alert(`🎉 VICTOIRE ! ${winner.name} remporte la partie avec ${winner.vp} Points de Victoire !`);
            location.reload();
        }
    }

    updateUI() {
        const me = this.players[this.currentTurn];
        if (!me) return;

        Array.of('wood', 'brick', 'sheep', 'wheat', 'ore').forEach(r => document.getElementById(`res-${r}`).textContent = me.resources[r]);
        Array.of('cloth', 'coin', 'paper').forEach(c => document.getElementById(`com-${c}`).textContent = me.commodities[c]);
        document.getElementById('prog-count').textContent = me.progressCards.length;

        Array.of('trade', 'politics', 'science').forEach(i => {
            const lvl = me.improvements[i];
            document.getElementById(`lvl-${i}`).textContent = lvl;
            document.getElementById(`cost-${i}`).textContent = Math.min(5, lvl + 1);
            const ownerId = this.metropolisOwners[i];
            const badge = document.getElementById(`metro-badge-${i}`);
            if (ownerId === this.currentTurn) badge.textContent = '👑';
            else if (ownerId !== null) badge.textContent = '🔒';
            else badge.textContent = '';
        });

        const banner = document.getElementById('turn-banner');
        if (this.setupPhase) {
            banner.textContent = this.setupIndex < this.players.length ? `Placement initial : ${this.players[this.currentTurn].name} — Colonie + Route` : `Placement initial : ${this.players[this.currentTurn].name} — Ville + Route`;
            banner.style.background = "#e67e22";
        } else if (this.movingRobber) {
            banner.textContent = "🦹 Déplacez le Voleur sur une tuile !";
            banner.style.background = "#c0392b";
        } else {
            const cur = this.players[this.currentTurn];
            banner.textContent = cur.isAI ? `Tour de ${cur.name}...` : `Tour de ${cur.name} — à vous de jouer !`;
            banner.style.background = cur.color;
        }

        const steps = document.querySelectorAll('#barbarian-steps .step');
        steps.forEach((s, idx) => s.classList.toggle('active', idx <= this.barbarianPos));

        const totalCities = this.vertices.filter(v => v.building && v.building.type === 'city').length;
        const totalDef = this.players.reduce((acc, p) => acc + p.knights.filter(k => k.active).reduce((s, k) => s + k.level, 0), 0);
        document.getElementById('defense-status').textContent = `🛡️ Défense: ${totalDef} | 🏙️ Villes: ${totalCities}`;

        const pList = document.getElementById('players-list');
        pList.innerHTML = '';
        this.players.forEach(p => {
            const resCount = Object.values(p.resources).reduce((a, b) => a + b, 0);
            const comCount = Object.values(p.commodities).reduce((a, b) => a + b, 0);
            const activeDef = p.knights.filter(k => k.active).reduce((s, k) => s + k.level, 0);
            const metroCount = Object.values(this.metropolisOwners).filter(id => id === p.id).length;
            const isDefender = this.defenderOfCatanId === p.id;
            const isTurn = !this.setupPhase && this.currentTurn === p.id;

            const cardDiv = document.createElement('div');
            cardDiv.className = `player-card ${isTurn ? 'active-turn' : ''}`;
                        cardDiv.style.borderLeftColor = p.color;

            const headerDiv = document.createElement('div');
            headerDiv.className = 'p-header';

            const nameSpan = document.createElement('span');
            nameSpan.textContent = `${p.name} ${metroCount > 0 ? '👑'.repeat(metroCount) : ''} ${isDefender ? '🛡️' : ''}`;

            const vpSpan = document.createElement('span');
            vpSpan.textContent = `🏆 ${p.vp} / ${this.vpTarget} PV`;

            headerDiv.appendChild(nameSpan);
            headerDiv.appendChild(vpSpan);

            const statsDiv = document.createElement('div');
            statsDiv.className = 'p-stats';

            const statsItems = Array.of(
                `🃏 ${resCount} Res.`,
                `📦 ${comCount} March.`,
                `📜 ${p.progressCards.length} Prog.`,
                `⚔️ ${activeDef} Actif`
            );
            statsItems.forEach(txt => {
                const s = document.createElement('span');
                s.textContent = txt;
                statsDiv.appendChild(s);
            });

            cardDiv.appendChild(headerDiv);
            cardDiv.appendChild(statsDiv);
            pList.appendChild(cardDiv);
        });
    }

    log(msg) {
        const box = document.getElementById('log-entries');
        const entry = document.createElement('div');
        entry.textContent = `• ${msg}`;
        box.insertBefore(entry, box.firstChild);
    }
}

const game = new ColonistKnightsGame();

document.getElementById('start-btn').onclick = () => {
    const count = parseInt(document.getElementById('player-count').value, 10);
    const vp = parseInt(document.getElementById('vp-target').value, 10);
    const diff = document.getElementById('ai-difficulty').value;
    document.getElementById('setup-modal').classList.add('hidden');
    document.getElementById('game-container').classList.remove('hidden');
    game.init(count, vp, diff);
};

document.getElementById('roll-btn').onclick = () => game.rollDice();
document.getElementById('end-turn-btn').onclick = () => game.endTurn();
document.getElementById('rules-btn').onclick = () => document.getElementById('rules-modal').classList.remove('hidden');
document.getElementById('progress-btn').onclick = () => game.openProgressModal();
document.getElementById('trade-btn').onclick = () => game.openTradeModal();
document.getElementById('confirm-discard-btn').onclick = () => game.confirmDiscard();
document.getElementById('trade-players-btn').onclick = () => game.executePlayerTrade();
document.getElementById('trade-bank-btn').onclick = () => game.executeBankTrade();
