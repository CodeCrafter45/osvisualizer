document.addEventListener('DOMContentLoaded', () => {
    initNavigation();
    initCPUScheduling();
    initPageReplacement();
    initMemoryAllocation();
    initBankersAlgorithm();
});

/* =========================================
   NAVIGATION LOGIC
========================================= */
function initNavigation() {
    const navLinks = document.querySelectorAll('.nav-links li');
    const sections = document.querySelectorAll('.content-section');

    navLinks.forEach(link => {
        link.addEventListener('click', () => {
            // Remove active classes
            navLinks.forEach(l => l.classList.remove('active'));
            sections.forEach(s => s.classList.remove('active'));

            // Add active class to clicked link and corresponding section
            link.classList.add('active');
            const targetSection = document.getElementById(link.dataset.section);
            if (targetSection) {
                targetSection.classList.add('active');
            }
        });
    });
}

/* =========================================
   CPU SCHEDULING LOGIC (FCFS, SJF, RR)
========================================= */
let cpuProcesses = [];
let processIdCounter = 1;

function initCPUScheduling() {
    const addBtn = document.getElementById('add-process-btn');
    const runBtn = document.getElementById('run-cpu-btn');
    const resetBtn = document.getElementById('reset-cpu-btn');
    const tbody = document.getElementById('cpu-tbody');
    const algoSelect = document.getElementById('cpu-algo');
    const rrQuantumGroup = document.querySelector('.rr-quantum-group');

    algoSelect.addEventListener('change', (e) => {
        if (e.target.value === 'rr') {
            rrQuantumGroup.style.display = 'flex';
        } else {
            rrQuantumGroup.style.display = 'none';
        }
    });

    // Add initial processes
    addProcessRow(0, 5);
    addProcessRow(1, 3);
    addProcessRow(2, 8);
    addProcessRow(3, 6);

    addBtn.addEventListener('click', () => addProcessRow(0, 1));
    resetBtn.addEventListener('click', () => {
        tbody.innerHTML = '';
        cpuProcesses = [];
        processIdCounter = 1;
        document.getElementById('gantt-chart').innerHTML = '<div class="placeholder-text">Run simulation to view Gantt Chart</div>';
        document.getElementById('cpu-metrics').innerHTML = '';
        addProcessRow(0, 5);
        addProcessRow(1, 3);
    });

    runBtn.addEventListener('click', runCPUSimulation);
}

function addProcessRow(arrTime = 0, burstTime = 1) {
    const tbody = document.getElementById('cpu-tbody');
    const tr = document.createElement('tr');
    const pid = `P${processIdCounter++}`;

    tr.innerHTML = `
        <td>${pid}</td>
        <td><input type="number" class="arr-time" value="${arrTime}" min="0"></td>
        <td><input type="number" class="burst-time" value="${burstTime}" min="1"></td>
        <td><button class="btn danger-btn" onclick="this.closest('tr').remove()" style="padding: 0.5rem;"><i class="fa-solid fa-trash"></i></button></td>
    `;
    tbody.appendChild(tr);
}

function runCPUSimulation() {
    const rows = document.querySelectorAll('#cpu-tbody tr');
    cpuProcesses = [];

    rows.forEach((row, index) => {
        const pid = row.cells[0].innerText;
        const arrTime = parseInt(row.querySelector('.arr-time').value);
        const burstTime = parseInt(row.querySelector('.burst-time').value);
        cpuProcesses.push({
            id: pid,
            at: arrTime,
            bt: burstTime,
            rt: burstTime, // remaining time for RR
            colorClass: `color-${index % 10}`
        });
    });

    if (cpuProcesses.length === 0) return alert('Please add processes.');

    const algo = document.getElementById('cpu-algo').value;
    let result;

    if (algo === 'fcfs') {
        result = simulateFCFS([...cpuProcesses]);
    } else if (algo === 'sjf') {
        result = simulateSJF([...cpuProcesses]);
    } else if (algo === 'rr') {
        const quantum = parseInt(document.getElementById('rr-quantum').value);
        result = simulateRR([...cpuProcesses], quantum);
    }

    renderGanttChart(result.gantt);
    renderCPUMetrics(result.processes);
}

function simulateFCFS(processes) {
    processes.sort((a, b) => a.at - b.at);
    let currentTime = 0;
    let gantt = [];

    processes.forEach(p => {
        if (currentTime < p.at) {
            gantt.push({ id: 'IDLE', start: currentTime, end: p.at, colorClass: '' });
            currentTime = p.at;
        }
        gantt.push({ id: p.id, start: currentTime, end: currentTime + p.bt, colorClass: p.colorClass });

        p.ct = currentTime + p.bt;
        p.tat = p.ct - p.at;
        p.wt = p.tat - p.bt;
        currentTime = p.ct;
    });

    return { gantt, processes };
}

function simulateSJF(processes) {
    let currentTime = 0;
    let completed = 0;
    let gantt = [];
    const n = processes.length;
    let isCompleted = new Array(n).fill(false);

    while (completed !== n) {
        let idx = -1;
        let min_bt = Infinity;

        for (let i = 0; i < n; i++) {
            if (processes[i].at <= currentTime && isCompleted[i] === false) {
                if (processes[i].bt < min_bt) {
                    min_bt = processes[i].bt;
                    idx = i;
                }
                if (processes[i].bt === min_bt) {
                    if (processes[i].at < processes[idx].at) {
                        min_bt = processes[i].bt;
                        idx = i;
                    }
                }
            }
        }

        if (idx !== -1) {
            let p = processes[idx];
            gantt.push({ id: p.id, start: currentTime, end: currentTime + p.bt, colorClass: p.colorClass });
            currentTime += p.bt;
            p.ct = currentTime;
            p.tat = p.ct - p.at;
            p.wt = p.tat - p.bt;
            isCompleted[idx] = true;
            completed++;
        } else {
            // IDLE
            if (gantt.length > 0 && gantt[gantt.length - 1].id === 'IDLE') {
                gantt[gantt.length - 1].end++;
            } else {
                gantt.push({ id: 'IDLE', start: currentTime, end: currentTime + 1, colorClass: '' });
            }
            currentTime++;
        }
    }
    return { gantt, processes };
}

function simulateRR(processes, quantum) {
    let currentTime = 0;
    let completed = 0;
    let gantt = [];
    const n = processes.length;
    let queue = [];
    let isQueued = new Array(n).fill(false);

    processes.sort((a, b) => a.at - b.at);

    if (processes[0].at > 0) {
        gantt.push({ id: 'IDLE', start: 0, end: processes[0].at, colorClass: '' });
        currentTime = processes[0].at;
    }

    queue.push(processes[0]);
    isQueued[0] = true;

    while (completed !== n) {
        if (queue.length === 0) {
            // Find next process
            let nextP = processes.find((p, i) => !isQueued[i]);
            if (nextP) {
                if (currentTime < nextP.at) {
                    gantt.push({ id: 'IDLE', start: currentTime, end: nextP.at, colorClass: '' });
                    currentTime = nextP.at;
                }
                queue.push(nextP);
                isQueued[processes.indexOf(nextP)] = true;
            }
            continue;
        }

        let currentProcess = queue.shift();
        let currentProcessIndex = processes.findIndex(p => p.id === currentProcess.id);

        let executionTime = Math.min(quantum, currentProcess.rt);

        gantt.push({
            id: currentProcess.id,
            start: currentTime,
            end: currentTime + executionTime,
            colorClass: currentProcess.colorClass
        });

        currentTime += executionTime;
        currentProcess.rt -= executionTime;

        // Check for new arrivals
        for (let i = 0; i < n; i++) {
            if (processes[i].at <= currentTime && i !== currentProcessIndex && !isQueued[i] && processes[i].rt > 0) {
                queue.push(processes[i]);
                isQueued[i] = true;
            }
        }

        if (currentProcess.rt > 0) {
            queue.push(currentProcess);
        } else {
            currentProcess.ct = currentTime;
            currentProcess.tat = currentProcess.ct - currentProcess.at;
            currentProcess.wt = currentProcess.tat - currentProcess.bt;
            completed++;
        }
    }

    return { gantt, processes };
}

function renderGanttChart(gantt) {
    const container = document.getElementById('gantt-chart');
    container.innerHTML = '';

    if (gantt.length === 0) return;

    const totalTime = gantt[gantt.length - 1].end - gantt[0].start;

    gantt.forEach((block, i) => {
        const div = document.createElement('div');
        div.className = `gantt-block ${block.colorClass}`;
        if (block.id === 'IDLE') {
            div.style.background = 'transparent';
            div.style.color = 'var(--text-muted)';
        }

        const width = ((block.end - block.start) / totalTime) * 100;
        div.style.width = `${width}%`;
        div.innerText = block.id;

        if (i === 0) div.setAttribute('data-start', block.start);

        const timeDiv = document.createElement('div');
        timeDiv.className = 'gantt-time';
        timeDiv.innerText = block.end;
        div.appendChild(timeDiv);

        container.appendChild(div);
    });
}

function renderCPUMetrics(processes) {
    const metricsDiv = document.getElementById('cpu-metrics');
    let totalTat = 0, totalWt = 0;

    processes.forEach(p => {
        totalTat += p.tat;
        totalWt += p.wt;
    });

    const avgTat = (totalTat / processes.length).toFixed(2);
    const avgWt = (totalWt / processes.length).toFixed(2);

    metricsDiv.innerHTML = `
        <div class="metric-card">
            <div class="metric-title">Average Turnaround Time</div>
            <div class="metric-value">${avgTat} ms</div>
        </div>
        <div class="metric-card">
            <div class="metric-title">Average Waiting Time</div>
            <div class="metric-value">${avgWt} ms</div>
        </div>
    `;
}

/* =========================================
   PAGE REPLACEMENT LOGIC (FIFO, LRU)
========================================= */
function initPageReplacement() {
    const runBtn = document.getElementById('run-page-btn');
    runBtn.addEventListener('click', runPageSimulation);
}

function runPageSimulation() {
    const algo = document.getElementById('page-algo').value;
    const framesCount = parseInt(document.getElementById('frames-count').value);
    const refStringInput = document.getElementById('reference-string').value;

    const pages = refStringInput.split(',').map(s => parseInt(s.trim())).filter(n => !isNaN(n));

    if (pages.length === 0 || framesCount <= 0) return alert('Invalid inputs for Page Replacement.');

    let result;
    if (algo === 'fifo') result = simulateFIFO(pages, framesCount);
    if (algo === 'lru') result = simulateLRU(pages, framesCount);

    renderPageFrames(result.steps);
    renderPageMetrics(result.hits, result.faults);
}

function simulateFIFO(pages, framesCount) {
    let frames = [];
    let steps = [];
    let hits = 0;
    let faults = 0;
    let insertIndex = 0;

    pages.forEach(page => {
        let step = { page: page, frames: [...frames], isHit: false };

        if (frames.includes(page)) {
            hits++;
            step.isHit = true;
        } else {
            faults++;
            if (frames.length < framesCount) {
                frames.push(page);
            } else {
                frames[insertIndex] = page;
                insertIndex = (insertIndex + 1) % framesCount;
            }
            step.frames = [...frames];
        }
        steps.push(step);
    });

    return { steps, hits, faults };
}

function simulateLRU(pages, framesCount) {
    let frames = [];
    let steps = [];
    let hits = 0;
    let faults = 0;
    let lastUsed = new Map(); // page -> index

    pages.forEach((page, i) => {
        let step = { page: page, frames: [...frames], isHit: false };

        if (frames.includes(page)) {
            hits++;
            step.isHit = true;
            lastUsed.set(page, i);
        } else {
            faults++;
            if (frames.length < framesCount) {
                frames.push(page);
            } else {
                let lruPage = frames[0];
                let minIndex = lastUsed.get(lruPage);

                for (let j = 1; j < frames.length; j++) {
                    if (lastUsed.get(frames[j]) < minIndex) {
                        minIndex = lastUsed.get(frames[j]);
                        lruPage = frames[j];
                    }
                }
                let replaceIdx = frames.indexOf(lruPage);
                frames[replaceIdx] = page;
            }
            lastUsed.set(page, i);
            step.frames = [...frames];
        }
        steps.push(step);
    });

    return { steps, hits, faults };
}

function renderPageFrames(steps) {
    const container = document.getElementById('page-frames-container');
    container.innerHTML = '';

    steps.forEach((step, idx) => {
        // Animation delay for step-by-step feel
        setTimeout(() => {
            const stepDiv = document.createElement('div');
            stepDiv.className = 'page-step';

            const refVal = document.createElement('div');
            refVal.className = 'reference-val';
            refVal.innerText = step.page;
            stepDiv.appendChild(refVal);

            // Reverse so top of frame is index 0
            const reversedFrames = [...step.frames].reverse();

            // Pad empty frames
            const framesCount = parseInt(document.getElementById('frames-count').value);
            for (let i = 0; i < framesCount; i++) {
                const box = document.createElement('div');
                box.className = 'frame-box';
                if (reversedFrames[i] !== undefined) {
                    box.innerText = reversedFrames[i];
                    if (step.isHit && reversedFrames[i] === step.page) {
                        box.classList.add('hit');
                    } else if (!step.isHit && reversedFrames[i] === step.page) {
                        box.classList.add('fault');
                    }
                }
                stepDiv.appendChild(box);
            }

            const badge = document.createElement('div');
            badge.className = `status-badge ${step.isHit ? 'hit' : 'fault'}`;
            badge.innerText = step.isHit ? 'HIT' : 'FAULT';
            stepDiv.appendChild(badge);

            container.appendChild(stepDiv);
        }, idx * 200); // 200ms per step animation
    });
}

function renderPageMetrics(hits, faults) {
    const metricsDiv = document.getElementById('page-metrics');
    const total = hits + faults;
    const hitRatio = total === 0 ? 0 : ((hits / total) * 100).toFixed(1);

    metricsDiv.innerHTML = `
        <div class="metric-card">
            <div class="metric-title">Page Faults</div>
            <div class="metric-value danger" style="color: var(--danger)">${faults}</div>
        </div>
        <div class="metric-card">
            <div class="metric-title">Page Hits</div>
            <div class="metric-value success" style="color: var(--success)">${hits}</div>
        </div>
        <div class="metric-card">
            <div class="metric-title">Hit Ratio</div>
            <div class="metric-value">${hitRatio}%</div>
        </div>
    `;
}

/* =========================================
   MEMORY ALLOCATION LOGIC (First, Best Fit)
========================================= */
function initMemoryAllocation() {
    document.getElementById('run-mem-btn').addEventListener('click', runMemorySimulation);
}

function runMemorySimulation() {
    const algo = document.getElementById('mem-algo').value;
    const blocksInput = document.getElementById('block-sizes').value;
    const procsInput = document.getElementById('process-sizes').value;

    const blockSizes = blocksInput.split(',').map(s => parseInt(s.trim())).filter(n => !isNaN(n));
    const processSizes = procsInput.split(',').map(s => parseInt(s.trim())).filter(n => !isNaN(n));

    if (blockSizes.length === 0 || processSizes.length === 0) return alert('Invalid memory inputs');

    let blocks = blockSizes.map((size, id) => ({ id: id + 1, size, allocated: [] }));
    let processes = processSizes.map((size, id) => ({ id: `P${id + 1}`, size, allocatedTo: -1 }));

    if (algo === 'first-fit') {
        processes.forEach(p => {
            for (let i = 0; i < blocks.length; i++) {
                let used = blocks[i].allocated.reduce((sum, alloc) => sum + alloc.size, 0);
                if (blocks[i].size - used >= p.size) {
                    blocks[i].allocated.push(p);
                    p.allocatedTo = blocks[i].id;
                    break;
                }
            }
        });
    } else if (algo === 'best-fit') {
        processes.forEach(p => {
            let bestIdx = -1;
            let minDiff = Infinity;
            for (let i = 0; i < blocks.length; i++) {
                let used = blocks[i].allocated.reduce((sum, alloc) => sum + alloc.size, 0);
                let remaining = blocks[i].size - used;
                if (remaining >= p.size && remaining < minDiff) {
                    minDiff = remaining;
                    bestIdx = i;
                }
            }
            if (bestIdx !== -1) {
                blocks[bestIdx].allocated.push(p);
                p.allocatedTo = blocks[bestIdx].id;
            }
        });
    }

    renderMemoryBlocks(blocks, processes);
}

function renderMemoryBlocks(blocks, processes) {
    const container = document.getElementById('memory-blocks-container');
    container.innerHTML = '';

    blocks.forEach(block => {
        const div = document.createElement('div');
        div.className = 'memory-block';

        const info = document.createElement('div');
        info.className = 'memory-block-info';
        info.innerText = `Block ${block.id} (${block.size} KB)`;
        div.appendChild(info);

        const space = document.createElement('div');
        space.className = 'memory-block-space';

        let usedSize = 0;
        block.allocated.forEach((p, index) => {
            usedSize += p.size;
            const pDiv = document.createElement('div');
            pDiv.className = `allocated-process color-${index % 10}`;
            pDiv.style.width = `${(p.size / block.size) * 100}%`;
            pDiv.innerText = `${p.id} (${p.size})`;
            space.appendChild(pDiv);
        });

        const freeLabel = document.createElement('div');
        freeLabel.className = 'free-space-label';
        freeLabel.innerText = `${block.size - usedSize} KB Free`;
        space.appendChild(freeLabel);

        div.appendChild(space);
        container.appendChild(div);
    });

    const metricsDiv = document.getElementById('mem-metrics');
    let unallocated = processes.filter(p => p.allocatedTo === -1);

    if (unallocated.length > 0) {
        metricsDiv.innerHTML = `<div class="unsafe-box" style="width: 100%;">
            <i class="fa-solid fa-triangle-exclamation"></i> 
            Processes not allocated: ${unallocated.map(p => p.id).join(', ')}
        </div>`;
    } else {
        metricsDiv.innerHTML = `<div class="safe-sequence-box" style="width: 100%;">
            <i class="fa-solid fa-check-circle"></i> All processes successfully allocated!
        </div>`;
    }
}

/* =========================================
   DEADLOCK LOGIC (Banker's Algorithm)
========================================= */
let bankersData = {
    numP: 0,
    numR: 0
};

function initBankersAlgorithm() {
    document.getElementById('generate-bankers-btn').addEventListener('click', generateBankersTable);
    document.getElementById('run-bankers-btn').addEventListener('click', runBankersAlgorithm);
}

function generateBankersTable() {
    const numP = parseInt(document.getElementById('num-processes').value);
    const numR = parseInt(document.getElementById('num-resources').value);
    bankersData.numP = numP;
    bankersData.numR = numR;

    document.getElementById('bankers-tables-container').style.display = 'block';

    const allocDiv = document.getElementById('allocation-matrix');
    const maxDiv = document.getElementById('max-matrix');
    const availDiv = document.getElementById('available-resources');

    allocDiv.innerHTML = createMatrixHTML('alloc', numP, numR);
    maxDiv.innerHTML = createMatrixHTML('max', numP, numR);

    // Available array input
    let availHtml = '<table class="matrix-table"><tr>';
    for (let j = 0; j < numR; j++) {
        availHtml += `<td><input type="number" id="avail-0-${j}" min="0" value="0"></td>`;
    }
    availHtml += '</tr></table>';
    availDiv.innerHTML = availHtml;

    // Fill with sample data to make it easy for users
    fillSampleBankersData(numP, numR);
}

function createMatrixHTML(prefix, r, c) {
    let html = '<table class="matrix-table">';
    for (let i = 0; i < r; i++) {
        html += '<tr>';
        for (let j = 0; j < c; j++) {
            html += `<td><input type="number" id="${prefix}-${i}-${j}" min="0" value="0"></td>`;
        }
        html += '</tr>';
    }
    html += '</table>';
    return html;
}

function fillSampleBankersData(p, r) {
    if (p === 5 && r === 3) {
        const alloc = [[0, 1, 0], [2, 0, 0], [3, 0, 2], [2, 1, 1], [0, 0, 2]];
        const max = [[7, 5, 3], [3, 2, 2], [9, 0, 2], [2, 2, 2], [4, 3, 3]];
        const avail = [3, 3, 2];

        for (let i = 0; i < p; i++) {
            for (let j = 0; j < r; j++) {
                document.getElementById(`alloc-${i}-${j}`).value = alloc[i][j];
                document.getElementById(`max-${i}-${j}`).value = max[i][j];
            }
        }
        for (let j = 0; j < r; j++) document.getElementById(`avail-0-${j}`).value = avail[j];
    }
}

function runBankersAlgorithm() {
    const { numP, numR } = bankersData;
    if (numP === 0) return alert('Generate tables first!');

    let alloc = [], max = [], need = [], avail = [];

    // Parse inputs
    for (let i = 0; i < numP; i++) {
        alloc[i] = []; max[i] = []; need[i] = [];
        for (let j = 0; j < numR; j++) {
            alloc[i][j] = parseInt(document.getElementById(`alloc-${i}-${j}`).value);
            max[i][j] = parseInt(document.getElementById(`max-${i}-${j}`).value);
            need[i][j] = max[i][j] - alloc[i][j];
            if (need[i][j] < 0) return alert(`Error: Max is less than Alloc for P${i}`);
        }
    }
    for (let j = 0; j < numR; j++) {
        avail[j] = parseInt(document.getElementById(`avail-0-${j}`).value);
    }

    let finish = new Array(numP).fill(false);
    let safeSequence = [];
    let work = [...avail];
    let count = 0;

    // Simulate step by step conceptually
    while (count < numP) {
        let found = false;
        for (let p = 0; p < numP; p++) {
            if (!finish[p]) {
                let canExecute = true;
                for (let j = 0; j < numR; j++) {
                    if (need[p][j] > work[j]) {
                        canExecute = false;
                        break;
                    }
                }

                if (canExecute) {
                    for (let j = 0; j < numR; j++) work[j] += alloc[p][j];
                    safeSequence.push(p);
                    finish[p] = true;
                    found = true;
                    count++;
                }
            }
        }
        if (!found) break; // unsafe state
    }

    renderBankersResult(count === numP, safeSequence);
}

function renderBankersResult(isSafe, sequence) {
    const viz = document.getElementById('bankers-visualization');
    viz.innerHTML = '';

    if (isSafe) {
        let html = `
            <div class="safe-sequence-box">
                <div><i class="fa-solid fa-shield-check" style="color: var(--success); font-size: 1.5rem;"></i> System is in a <strong>SAFE</strong> state.</div>
                <div style="width: 100%; display: flex; gap: 10px; align-items: center; margin-top: 10px; flex-wrap: wrap;">
        `;

        sequence.forEach((p, idx) => {
            html += `<div class="sequence-item color-${p % 10}">P${p}</div>`;
            if (idx < sequence.length - 1) {
                html += `<div class="sequence-arrow"><i class="fa-solid fa-arrow-right"></i></div>`;
            }
        });

        html += `</div></div>`;
        viz.innerHTML = html;
    } else {
        viz.innerHTML = `
            <div class="unsafe-box">
                <i class="fa-solid fa-skull-crossbones" style="font-size: 2rem; margin-bottom: 10px;"></i>
                <h3>DEADLOCK DETECTED!</h3>
                <p>The system is in an <strong>UNSAFE</strong> state. Cannot satisfy resource requests.</p>
            </div>
        `;
    }
}
