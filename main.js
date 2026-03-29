const STORAGE_KEY = 'consistency_tracker_data';
const heatmapContainer = document.getElementById('heatmap');
const tooltip = document.getElementById('tooltip');
const modalOverlay = document.getElementById('modal-overlay');
const logForm = document.getElementById('log-form');
const closeModalBtn = document.getElementById('modal-close');
const modalTitle = document.getElementById('modal-date-title');

// Stats Elements
const statTotal = document.getElementById('stat-total');
const statStreak = document.getElementById('stat-streak');
const statLongest = document.getElementById('stat-longest-streak');

// Form Inputs
const inputCount = document.getElementById('problem-count');
const inputTopic = document.getElementById('topic');
const newLinkInput = document.getElementById('new-link-input');
const addLinkBtn = document.getElementById('add-link-btn');
const linkList = document.getElementById('link-list');

let currentDateSelection = null;
let currentLinks = [];

// Initialize App
function init() {
  const data = getStorageData();
  renderHeatmap(data);
  updateStats(data);
}

// LocalStorage Helper Functions
function getStorageData() {
  const rawData = localStorage.getItem(STORAGE_KEY);
  return rawData ? JSON.parse(rawData) : {};
}

function saveStorageData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  updateStats(data);
}

// Generate the Heatmap Grid
function renderHeatmap(data) {
  heatmapContainer.innerHTML = '';
  
  // Create last 365 days (plus padding to align cleanly)
  // Let's just create 365 straight blocks going back from today
  const today = new Date();
  // To simulate Github style where rows are days of the week, we need to find 
  // how many days to pad so today ends up on the correct row. (0=Sun, 6=Sat)
  const todayDayOfWeek = today.getDay(); 
  
  // We want to show a year back. 52 weeks * 7 = 364
  // We'll pad the beginning empty cells to align the start of the grid
  
  // Number of cells to generate
  const totalCells = 364 + todayDayOfWeek + 1; 

  const startDate = new Date(today);
  startDate.setDate(today.getDate() - (totalCells - 1));

  for (let i = 0; i < totalCells; i++) {
    const cellDate = new Date(startDate);
    cellDate.setDate(startDate.getDate() + i);
    
    const div = document.createElement('div');
    const isPadding = cellDate > today; // If logic goes past today (not possible with this config, but safe)
    
    if (isPadding) {
      div.className = 'day-cell filler';
      div.style.visibility = 'hidden';
      heatmapContainer.appendChild(div);
      continue;
    }

    const dateString = cellDate.toISOString().split('T')[0];
    const dayData = data[dateString] || { count: 0, links: [], topic: '', difficulty: '' };
    
    // Assign color level
    const count = parseInt(dayData.count);
    let level = 'level-0';
    if (count > 0 && count <= 2) level = 'level-1';
    else if (count >= 3 && count <= 5) level = 'level-2';
    else if (count >= 6 && count <= 8) level = 'level-3';
    else if (count >= 9) level = 'level-4';

    div.className = `day-cell ${level}`;
    div.dataset.date = dateString;
    div.dataset.count = dayData.count;
    div.dataset.topic = dayData.topic || 'No Topic';

    div.addEventListener('mouseenter', handleMouseEnter);
    div.addEventListener('mouseleave', handleMouseLeave);
    div.addEventListener('click', () => openModal(dateString, dayData));

    heatmapContainer.appendChild(div);
  }
}

// Tooltip Logic
function handleMouseEnter(e) {
  const rect = e.target.getBoundingClientRect();
  const date = e.target.dataset.date;
  const count = e.target.dataset.count;
  const topic = e.target.dataset.topic;

  document.getElementById('tt-date').textContent = new Date(date).toLocaleDateString(undefined, { 
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'
  });
  
  document.getElementById('tt-count').textContent = count > 0 ? `${count} problems` : 'No activity';
  document.getElementById('tt-topic').textContent = topic !== 'No Topic' ? topic : '';
  
  if (count == 0) document.getElementById('tt-topic').textContent = ''; // Hide topic if no activity

  tooltip.style.left = `${rect.left + window.scrollX - 70}px`;
  tooltip.style.top = `${rect.top + window.scrollY - 85}px`;
  tooltip.classList.add('show');
}

function handleMouseLeave() {
  tooltip.classList.remove('show');
}

// Modal Logic
function openModal(dateString, dayData) {
  currentDateSelection = dateString;
  modalTitle.textContent = `Log Activity: ${new Date(dateString).toLocaleDateString()}`;
  
  // Pre-fill form if data exists
  inputCount.value = dayData.count || '';
  inputTopic.value = dayData.topic || 'General';
  
  currentLinks = Array.isArray(dayData.links) ? [...dayData.links] : [];
  renderLinkList();
  
  const diffVal = dayData.difficulty || 'Easy';
  document.querySelector(`input[name="difficulty"][value="${diffVal}"]`).checked = true;

  modalOverlay.classList.add('active');
}

closeModalBtn.addEventListener('click', () => {
  modalOverlay.classList.remove('active');
});

modalOverlay.addEventListener('click', (e) => {
  if (e.target === modalOverlay) {
    modalOverlay.classList.remove('active');
  }
});

// Link Management Logic
function renderLinkList() {
  linkList.innerHTML = '';
  currentLinks.forEach((link, index) => {
    const li = document.createElement('li');
    li.className = 'link-item';
    li.innerHTML = `
      <a href="${link}" target="_blank">${link.length > 40 ? link.substring(0, 40) + '...' : link}</a>
      <button type="button" class="remove-link-btn" data-index="${index}">&times;</button>
    `;
    linkList.appendChild(li);
  });
}

addLinkBtn.addEventListener('click', () => {
    const link = newLinkInput.value.trim();
    if (link) {
        currentLinks.push(link);
        newLinkInput.value = '';
        renderLinkList();
        
        // Auto-increment problems solved
        const currentCount = parseInt(inputCount.value) || 0;
        inputCount.value = currentCount + 1;
    }
});

newLinkInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        e.preventDefault(); // Prevent accidental form submit
        addLinkBtn.click();
    }
});

linkList.addEventListener('click', (e) => {
    if (e.target.classList.contains('remove-link-btn')) {
        const index = e.target.dataset.index;
        currentLinks.splice(index, 1);
        renderLinkList();
        
        // Auto-decrement problems solved
        const currentCount = parseInt(inputCount.value) || 0;
        if (currentCount > 0) {
            inputCount.value = currentCount - 1;
        }
    }
});

// Form Submission
logForm.addEventListener('submit', (e) => {
  e.preventDefault();
  
  const selectedDiff = document.querySelector('input[name="difficulty"]:checked').value;
  const linksArray = [...currentLinks];

  const newData = {
    count: parseInt(inputCount.value) || 0,
    topic: inputTopic.value,
    difficulty: selectedDiff,
    links: linksArray
  };

  const data = getStorageData();
  data[currentDateSelection] = newData;
  saveStorageData(data);

  // Close & Re-render
  modalOverlay.classList.remove('active');
  renderHeatmap(data);
});

// Analytics Calculation
function updateStats(data) {
  let totalSolved = 0;
  let currentStreak = 0;
  let longestStreak = 0;
  let tempStreak = 0;

  // We need to calculate streaks by iterating through all dates from start to today
  // to ensure continuous day-by-day streak logic.
  const today = new Date();
  today.setHours(0,0,0,0);
  
  // Find oldest date in data, or use a default 1 year ago to avoid massive loops if empty
  const dates = Object.keys(data).sort();
  if (dates.length === 0) {
    statTotal.innerText = '0';
    statStreak.innerText = '0 🔥';
    statLongest.innerText = '0 🏆';
    return;
  }

  // Calculate global total
  dates.forEach(d => {
    totalSolved += parseInt(data[d].count || 0);
  });

  // Calculate streaks
  const startDateStr = dates[0];
  const start = new Date(startDateStr);
  start.setHours(0,0,0,0);

  // We loop from the very first entry until today
  for (let d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
    const sDate = d.toISOString().split('T')[0];
    const dayData = data[sDate];
    
    if (dayData && dayData.count > 0) {
      tempStreak++;
      if (tempStreak > longestStreak) {
        longestStreak = tempStreak;
      }
    } else {
      tempStreak = 0;
    }
    
    // Check if the loop is exactly on today or yesterday
    if (d.getTime() === today.getTime()) {
      currentStreak = tempStreak;
      
      // If today is 0, check if yesterday was active. If yesterday was active, streak is maintained visually for today until tomorrow
      // But strictest logic: if today count is 0, streak is broken(0). 
      // Many trackers allow today to be 0 and keep streak from yesterday, 
      // but if today is 0 and it's "today", currentStreak will legitimately be 0 if we reset it.
      // Wait, let's allow a 1-day grace for 'today' so if they haven't logged today yet it uses yesterday's streak.
      if (currentStreak === 0) {
        // Did they log yesterday?
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        const yStr = yesterday.toISOString().split('T')[0];
        if (data[yStr] && data[yStr].count > 0) {
            // Count streak up to yesterday, and give them today to finish
            // Let's recalculate streak strictly up to yesterday
            let yStreak = 0;
            for (let yd = new Date(start); yd <= yesterday; yd.setDate(yd.getDate() + 1)) {
              const ydStr = yd.toISOString().split('T')[0];
              if (data[ydStr] && data[ydStr].count > 0) yStreak++;
              else yStreak = 0;
            }
            currentStreak = yStreak;
        }
      }
    }
  }

  statTotal.innerText = totalSolved;
  statStreak.innerText = `${currentStreak} 🔥`;
  statLongest.innerText = `${longestStreak} 🏆`;
}

// Boot up
document.addEventListener('DOMContentLoaded', init);
