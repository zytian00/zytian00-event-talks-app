// ==========================================================================
// APP STATE & CONSTANTS
// ==========================================================================
let releaseNotes = [];
let filteredNotes = [];
let currentFilterType = 'all';
let currentSearchQuery = '';
let currentSortOrder = 'newest';
let selectedNote = null;

// DOM Elements
const btnRefresh = document.getElementById('btn-refresh');
const refreshIcon = document.getElementById('refresh-icon');
const statusBadge = document.getElementById('status-badge');
const statusText = document.getElementById('status-text');
const lastUpdatedTime = document.getElementById('last-updated-time');

// Stats Elements
const valTotal = document.getElementById('val-total');
const valFeatures = document.getElementById('val-features');
const valIssues = document.getElementById('val-issues');
const valAnnouncements = document.getElementById('val-announcements');

// Control Elements
const searchInput = document.getElementById('search-input');
const searchClear = document.getElementById('search-clear');
const filterPillsContainer = document.getElementById('filter-pills-container');
const sortSelect = document.getElementById('sort-select');
const btnResetFilters = document.getElementById('btn-reset-filters');

// Layout Elements
const notesGrid = document.getElementById('notes-grid');
const mainLoader = document.getElementById('main-loader');
const emptyState = document.getElementById('empty-state');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCountCurrent = document.getElementById('char-count-current');
const charCountLimit = document.getElementById('char-count-limit');
const charProgress = document.getElementById('char-progress');
const charCountWrapper = document.querySelector('.char-count-wrapper');
const previewBadge = document.getElementById('preview-badge');
const previewDate = document.getElementById('preview-date');
const previewSourceText = document.getElementById('preview-source-text');
const btnSuggestHashtags = document.getElementById('btn-suggest-hashtags');
const btnCopyTweet = document.getElementById('btn-copy-tweet');
const btnPublishTweet = document.getElementById('btn-publish-tweet');
const btnCloseModal = document.getElementById('btn-close-modal');

// Twitter Intent Limit
const TWEET_LIMIT = 280;
const CIRCUMFERENCE = 2 * Math.PI * 8; // r = 8 for SVG circle progress

// ==========================================================================
// INITIALIZATION
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    // Initial fetch
    fetchReleaseNotes(false);
    
    // Bind Event Listeners
    btnRefresh.addEventListener('click', () => fetchReleaseNotes(true));
    searchInput.addEventListener('input', handleSearchInput);
    searchClear.addEventListener('click', clearSearch);
    filterPillsContainer.addEventListener('click', handleFilterPillClick);
    sortSelect.addEventListener('change', handleSortChange);
    btnResetFilters.addEventListener('click', resetFilters);
    
    // Modal Event Listeners
    btnCloseModal.addEventListener('click', closeTweetComposer);
    btnSuggestHashtags.addEventListener('click', suggestHashtags);
    btnCopyTweet.addEventListener('click', copyTweetToClipboard);
    btnPublishTweet.addEventListener('click', publishTweet);
    tweetTextarea.addEventListener('input', updateCharCount);
    
    // Close modal on overlay click
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) closeTweetComposer();
    });

    // Close modal on Escape key press
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && tweetModal.style.display !== 'none') {
            closeTweetComposer();
        }
    });
});

// ==========================================================================
// DATA FETCHING & PARSING
// ==========================================================================
async function fetchReleaseNotes(forceRefresh = false) {
    // Show Loading state
    setLoadingState(true);
    
    try {
        const url = `/api/release-notes${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`Server returned status ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.status === 'success' || result.status === 'warning') {
            releaseNotes = result.data || [];
            
            // Update UI status badges
            updateStatusIndicator(result);
            
            // Calculate global analytics totals
            updateStatsDashboard(releaseNotes);
            
            // Apply current filters & Render
            applyFiltersAndSort();
        } else {
            throw new Error(result.message || 'Unknown error occurred.');
        }
        
    } catch (error) {
        console.error('Error fetching release notes:', error);
        showErrorState(error.message);
    } finally {
        setLoadingState(false);
    }
}

function setLoadingState(isLoading) {
    if (isLoading) {
        btnRefresh.disabled = true;
        refreshIcon.classList.add('spin-anim');
        mainLoader.style.display = 'flex';
        notesGrid.style.display = 'none';
        emptyState.style.display = 'none';
    } else {
        btnRefresh.disabled = false;
        refreshIcon.classList.remove('spin-anim');
        mainLoader.style.display = 'none';
    }
}

function updateStatusIndicator(result) {
    // Update badge class & text
    statusBadge.className = 'status-badge';
    
    if (result.status === 'success') {
        statusBadge.classList.add('live');
        statusText.textContent = result.source === 'live' ? 'Feed Live' : 'Feed Cached';
    } else if (result.status === 'warning') {
        statusBadge.classList.add('warning');
        statusText.textContent = 'Offline Fallback';
        alert(`Warning: ${result.message}`);
    }
    
    // Update timestamp
    const dateObj = new Date(result.last_updated * 1000);
    lastUpdatedTime.textContent = `Last updated: ${dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
}

// ==========================================================================
// STATISTICS & ANALYTICS
// ==========================================================================
function updateStatsDashboard(notes) {
    const total = notes.length;
    const features = notes.filter(n => n.type.toLowerCase() === 'feature').length;
    const issues = notes.filter(n => n.type.toLowerCase() === 'issue').length;
    const announcements = notes.filter(n => n.type.toLowerCase() === 'announcement').length;
    
    // Animate stats values rising
    animateValue(valTotal, total);
    animateValue(valFeatures, features);
    animateValue(valIssues, issues);
    animateValue(valAnnouncements, announcements);
}

function animateValue(element, targetValue) {
    let start = 0;
    const duration = 800; // ms
    const startTime = performance.now();
    
    function update(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        // Ease-out quad
        const easeProgress = progress * (2 - progress);
        const currentValue = Math.floor(start + easeProgress * (targetValue - start));
        
        element.textContent = targetValue === 0 ? '0' : currentValue;
        
        if (progress < 1) {
            requestAnimationFrame(update);
        } else {
            element.textContent = targetValue;
        }
    }
    
    requestAnimationFrame(update);
}

// ==========================================================================
// RENDERING CONTENT CARDS
// ==========================================================================
function renderNotes() {
    notesGrid.innerHTML = '';
    
    if (filteredNotes.length === 0) {
        notesGrid.style.display = 'none';
        emptyState.style.display = 'flex';
        return;
    }
    
    emptyState.style.display = 'none';
    notesGrid.style.display = 'grid';
    
    filteredNotes.forEach(note => {
        const card = document.createElement('div');
        const cardTypeClass = `type-${note.type.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
        card.className = `note-card ${cardTypeClass}`;
        card.id = `card-${note.id}`;
        
        // Icon logic per type
        let iconHtml = '<i class="fa-solid fa-square-info"></i>';
        if (note.type.toLowerCase() === 'feature') iconHtml = '<i class="fa-solid fa-wand-magic-sparkles"></i>';
        if (note.type.toLowerCase() === 'issue') iconHtml = '<i class="fa-solid fa-triangle-exclamation"></i>';
        if (note.type.toLowerCase() === 'announcement') iconHtml = '<i class="fa-solid fa-bullhorn"></i>';
        if (note.type.toLowerCase() === 'deprecated') iconHtml = '<i class="fa-solid fa-ban"></i>';
        
        card.innerHTML = `
            <div class="card-header">
                <span class="card-type-badge">
                    ${iconHtml}
                    ${note.type}
                </span>
                <span class="card-date">
                    <i class="fa-regular fa-calendar-days"></i>
                    ${note.date}
                </span>
            </div>
            <div class="card-body">
                ${note.content_html}
            </div>
            <div class="card-footer">
                <div class="card-footer-left">
                    <label class="card-select-label" for="select-${note.id}">
                        <input type="checkbox" id="select-${note.id}" class="card-checkbox" data-id="${note.id}">
                        <span>Select to Tweet</span>
                    </label>
                </div>
                <button class="btn btn-twitter btn-tweet-card" data-id="${note.id}">
                    <i class="fa-brands fa-x-twitter"></i>
                    <span>Tweet</span>
                </button>
            </div>
        `;
        
        notesGrid.appendChild(card);
    });
    
    // Bind click events to individual Tweet buttons
    document.querySelectorAll('.btn-tweet-card').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = e.currentTarget.getAttribute('data-id');
            openTweetComposer(id);
        });
    });

    // Bind selection checkbox changes
    document.querySelectorAll('.card-checkbox').forEach(checkbox => {
        checkbox.addEventListener('change', (e) => {
            const id = e.target.getAttribute('data-id');
            const cardElement = document.getElementById(`card-${id}`);
            if (e.target.checked) {
                cardElement.classList.add('selected-to-tweet');
                // Auto-open composer when selected (or let user collect them, but direct selection preview is cool!)
                openTweetComposer(id);
            } else {
                cardElement.classList.remove('selected-to-tweet');
            }
        });
    });
}

function showErrorState(message) {
    statusBadge.className = 'status-badge error';
    statusText.textContent = 'Sync Error';
    
    notesGrid.innerHTML = '';
    notesGrid.style.display = 'none';
    emptyState.style.display = 'flex';
    emptyState.querySelector('h3').textContent = 'Error Fetching Feed';
    emptyState.querySelector('p').textContent = message || 'We faced an issue reading the Google Cloud BigQuery RSS feed. Make sure you are connected to the network.';
}

// ==========================================================================
// SEARCH, SORT & FILTER LOGIC
// ==========================================================================
function applyFiltersAndSort() {
    // 1. Filter by category pill
    filteredNotes = releaseNotes.filter(note => {
        if (currentFilterType === 'all') return true;
        return note.type.toLowerCase() === currentFilterType.toLowerCase();
    });
    
    // 2. Filter by search keywords
    if (currentSearchQuery.trim() !== '') {
        const query = currentSearchQuery.toLowerCase().trim();
        filteredNotes = filteredNotes.filter(note => {
            return note.date.toLowerCase().includes(query) || 
                   note.type.toLowerCase().includes(query) || 
                   note.content_text.toLowerCase().includes(query);
        });
    }
    
    // 3. Sort by date
    filteredNotes.sort((a, b) => {
        // Parse dates. Since they are e.g. "June 15, 2026", we can parse them.
        const dateA = new Date(a.date);
        const dateB = new Date(b.date);
        
        if (currentSortOrder === 'newest') {
            return dateB - dateA;
        } else {
            return dateA - dateB;
        }
    });
    
    // Render the processed list
    renderNotes();
}

function handleSearchInput(e) {
    currentSearchQuery = e.target.value;
    if (currentSearchQuery.length > 0) {
        searchClear.style.display = 'flex';
    } else {
        searchClear.style.display = 'none';
    }
    applyFiltersAndSort();
}

function clearSearch() {
    searchInput.value = '';
    currentSearchQuery = '';
    searchClear.style.display = 'none';
    applyFiltersAndSort();
}

function handleFilterPillClick(e) {
    if (!e.target.classList.contains('filter-pill')) return;
    
    // Remove active class from all pills
    document.querySelectorAll('.filter-pill').forEach(pill => {
        pill.classList.remove('active');
    });
    
    // Add active class to clicked pill
    e.target.classList.add('active');
    
    // Update active filter and reprocess
    currentFilterType = e.target.getAttribute('data-type');
    applyFiltersAndSort();
}

function handleSortChange(e) {
    currentSortOrder = e.target.value;
    applyFiltersAndSort();
}

function resetFilters() {
    searchInput.value = '';
    currentSearchQuery = '';
    searchClear.style.display = 'none';
    
    document.querySelectorAll('.filter-pill').forEach(pill => {
        pill.classList.remove('active');
        if (pill.getAttribute('data-type') === 'all') {
            pill.classList.add('active');
        }
    });
    currentFilterType = 'all';
    sortSelect.value = 'newest';
    currentSortOrder = 'newest';
    
    applyFiltersAndSort();
}

// ==========================================================================
// TWEET COMPOSER MODAL & SHARING
// ==========================================================================
function openTweetComposer(noteId) {
    selectedNote = releaseNotes.find(n => n.id === noteId);
    if (!selectedNote) return;
    
    // Mark the card checkbox as checked
    const checkbox = document.getElementById(`select-${noteId}`);
    if (checkbox) checkbox.checked = true;
    const cardElement = document.getElementById(`card-${noteId}`);
    if (cardElement) cardElement.classList.add('selected-to-tweet');
    
    // Populate source preview
    previewBadge.className = 'badge';
    previewBadge.textContent = selectedNote.type;
    
    // Add proper CSS category colors to badge
    const badgeType = selectedNote.type.toLowerCase();
    previewBadge.style.backgroundColor = `var(--color-${badgeType}-bg)`;
    previewBadge.style.color = `var(--color-${badgeType})`;
    previewBadge.style.border = `1px solid var(--color-${badgeType}-border)`;
    
    previewDate.textContent = selectedNote.date;
    previewSourceText.textContent = selectedNote.content_text;
    
    // Build initial tweet text
    // Example:
    // Google BigQuery Update (June 15, 2026) - Feature:
    // Use Gemini Cloud Assist to optimize query performance in BigQuery...
    // 
    // Link: https://docs.cloud.google.com/bigquery/docs/release-notes#June_15_2026
    let typeEmoji = '📢';
    if (badgeType === 'feature') typeEmoji = '✨';
    if (badgeType === 'issue') typeEmoji = '⚠️';
    if (badgeType === 'announcement') typeEmoji = '📣';
    if (badgeType === 'deprecated') typeEmoji = '🚫';
    
    let baseTweetText = `${typeEmoji} Google BigQuery Update (${selectedNote.date}) - ${selectedNote.type}:\n`;
    
    // Append content, truncate slightly if it is massive to keep total under 280
    // But we let the user adjust it in the text area.
    let contentSnippet = selectedNote.content_text;
    
    // Create link structure
    const linkText = `\n\nRead more: ${selectedNote.link}`;
    
    // Calculate space left for content
    const baseLength = baseTweetText.length + linkText.length;
    const maxContentLength = TWEET_LIMIT - baseLength - 10; // extra padding
    
    if (contentSnippet.length > maxContentLength) {
        contentSnippet = contentSnippet.substring(0, maxContentLength) + '...';
    }
    
    tweetTextarea.value = `${baseTweetText}${contentSnippet}${linkText}`;
    
    // Show Modal
    tweetModal.style.display = 'flex';
    tweetModal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden'; // Lock background scroll
    
    // Focus textarea
    tweetTextarea.focus();
    tweetTextarea.setSelectionRange(0, 0); // scroll to top
    
    updateCharCount();
}

function closeTweetComposer() {
    tweetModal.style.display = 'none';
    tweetModal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = 'auto'; // Restore background scroll
    
    // Uncheck and remove class from all checkboxes unless user wants to persist them
    // For simplicity, we just clear the composer state.
    if (selectedNote) {
        const checkbox = document.getElementById(`select-${selectedNote.id}`);
        if (checkbox) checkbox.checked = false;
        const cardElement = document.getElementById(`card-${selectedNote.id}`);
        if (cardElement) cardElement.classList.remove('selected-to-tweet');
    }
    selectedNote = null;
}

function updateCharCount() {
    const textLength = tweetTextarea.value.length;
    charCountCurrent.textContent = textLength;
    
    // Progress ring calculation
    const progress = Math.min(textLength / TWEET_LIMIT, 1);
    const offset = CIRCUMFERENCE - (progress * CIRCUMFERENCE);
    charProgress.style.strokeDashoffset = offset;
    
    // Style adjustments based on limits
    charCountWrapper.className = 'char-count-wrapper';
    
    if (textLength > TWEET_LIMIT) {
        charCountWrapper.classList.add('overlimit');
        charProgress.style.stroke = 'var(--color-error)';
        btnPublishTweet.disabled = true;
    } else if (textLength > TWEET_LIMIT - 30) {
        charCountWrapper.classList.add('warning');
        charProgress.style.stroke = 'var(--color-warning)';
        btnPublishTweet.disabled = false;
    } else {
        charProgress.style.stroke = 'var(--color-twitter)';
        btnPublishTweet.disabled = false;
    }
}

function suggestHashtags() {
    const hashtags = ' #GoogleCloud #BigQuery #DataAnalytics #CloudDatabase';
    const currentVal = tweetTextarea.value;
    
    // Check if hashtags are already present
    if (!currentVal.includes('#BigQuery')) {
        // Try to insert before the link, or at the end
        const readMoreIndex = currentVal.lastIndexOf('\n\nRead more:');
        if (readMoreIndex !== -1) {
            tweetTextarea.value = currentVal.slice(0, readMoreIndex) + hashtags + currentVal.slice(readMoreIndex);
        } else {
            tweetTextarea.value = currentVal + hashtags;
        }
        updateCharCount();
        
        // Visual toast feedback (could expand, but button state change is simple & clean)
        const originalText = btnSuggestHashtags.innerHTML;
        btnSuggestHashtags.innerHTML = '<i class="fa-solid fa-check"></i> Tags Added';
        btnSuggestHashtags.disabled = true;
        setTimeout(() => {
            btnSuggestHashtags.innerHTML = originalText;
            btnSuggestHashtags.disabled = false;
        }, 1500);
    }
}

async function copyTweetToClipboard() {
    try {
        await navigator.clipboard.writeText(tweetTextarea.value);
        
        // Show success animation on the button
        const copyIcon = document.getElementById('copy-icon');
        const copyBtnText = btnCopyTweet.querySelector('span');
        
        copyIcon.className = 'fa-solid fa-circle-check';
        copyIcon.style.color = 'var(--color-success)';
        copyBtnText.textContent = 'Copied!';
        
        setTimeout(() => {
            copyIcon.className = 'fa-solid fa-copy';
            copyIcon.style.color = '';
            copyBtnText.textContent = 'Copy Text';
        }, 2000);
        
    } catch (err) {
        console.error('Failed to copy text: ', err);
        alert('Could not copy text automatically. Please select the text and copy manually.');
    }
}

function publishTweet() {
    const text = tweetTextarea.value;
    if (text.length > TWEET_LIMIT) {
        alert('Your tweet exceeds the 280-character limit! Please shorten it before publishing.');
        return;
    }
    
    const encodedText = encodeURIComponent(text);
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodedText}`;
    
    // Open in new window/tab
    window.open(twitterUrl, '_blank', 'noopener,noreferrer');
}
