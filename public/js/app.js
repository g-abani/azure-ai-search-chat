class AzureAISearchChat {
    constructor() {
        this.conversationId = this.generateId();
        this.isSearchMode = false;
        this.initializeElements();
        this.bindEvents();
        this.autoResizeTextarea();
    }

    initializeElements() {
        this.chatMessages = document.getElementById('chatMessages');
        this.messageInput = document.getElementById('messageInput');
        this.sendButton = document.getElementById('sendMessage');
        this.searchModeToggle = document.getElementById('searchModeToggle');
        this.currentModeLabel = document.getElementById('currentMode');
        this.sidebar = document.getElementById('sidebar');
        this.sidebarContent = document.getElementById('sidebarContent');
        this.toggleSidebarBtn = document.getElementById('toggleSidebar');
        this.closeSidebarBtn = document.getElementById('closeSidebar');
        this.clearChatBtn = document.getElementById('clearChat');
        this.loadingOverlay = document.getElementById('loadingOverlay');
        this.errorToast = document.getElementById('errorToast');
        this.errorMessage = document.getElementById('errorMessage');
        this.closeErrorBtn = document.getElementById('closeError');
    }

    bindEvents() {
        // Send message events
        this.sendButton.addEventListener('click', () => this.handleSendMessage());
        this.messageInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.handleSendMessage();
            }
        });

        // Mode toggle
        this.searchModeToggle.addEventListener('change', () => this.toggleSearchMode());

        // Sidebar events
        this.toggleSidebarBtn.addEventListener('click', () => this.toggleSidebar());
        this.closeSidebarBtn.addEventListener('click', () => this.closeSidebar());

        // Clear chat
        this.clearChatBtn.addEventListener('click', () => this.clearChat());

        // Error toast
        this.closeErrorBtn.addEventListener('click', () => this.hideError());

        // Auto-hide error after 5 seconds
        this.errorToast.addEventListener('transitionend', () => {
            if (this.errorToast.classList.contains('show')) {
                setTimeout(() => this.hideError(), 5000);
            }
        });
    }

    autoResizeTextarea() {
        this.messageInput.addEventListener('input', () => {
            this.messageInput.style.height = 'auto';
            this.messageInput.style.height = Math.min(this.messageInput.scrollHeight, 120) + 'px';
        });
    }

    generateId() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
            const r = Math.random() * 16 | 0;
            const v = c == 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }

    formatTimestamp(date) {
        return new Intl.DateTimeFormat('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        }).format(date);
    }

    toggleSearchMode() {
        this.isSearchMode = this.searchModeToggle.checked;
        this.currentModeLabel.textContent = this.isSearchMode ? 'Search Mode' : 'Chat Mode';
        
        const placeholder = this.isSearchMode 
            ? 'Search for specific information in your documents...'
            : 'Ask me anything about your documents...';
        this.messageInput.placeholder = placeholder;
    }

    toggleSidebar() {
        this.sidebar.classList.toggle('open');
    }

    closeSidebar() {
        this.sidebar.classList.remove('open');
    }

    clearChat() {
        // Keep only the system message
        const systemMessage = this.chatMessages.querySelector('.system-message');
        this.chatMessages.innerHTML = '';
        if (systemMessage) {
            this.chatMessages.appendChild(systemMessage);
        }
        
        // Generate new conversation ID
        this.conversationId = this.generateId();
        
        // Clear sidebar
        this.sidebarContent.innerHTML = '<p class="no-sources">No sources available. Start a conversation to see relevant documents.</p>';
        this.closeSidebar();
    }

    showLoading() {
        this.loadingOverlay.classList.add('show');
        this.sendButton.disabled = true;
        this.messageInput.disabled = true;
    }

    hideLoading() {
        this.loadingOverlay.classList.remove('show');
        this.sendButton.disabled = false;
        this.messageInput.disabled = false;
    }

    showError(message) {
        this.errorMessage.textContent = message;
        this.errorToast.classList.add('show');
    }

    hideError() {
        this.errorToast.classList.remove('show');
    }

    async handleSendMessage() {
        const message = this.messageInput.value.trim();
        if (!message) return;

        // Add user message to chat
        this.addUserMessage(message);
        this.messageInput.value = '';
        this.messageInput.style.height = 'auto';

        // Show loading
        this.showLoading();

        try {
            if (this.isSearchMode) {
                await this.performSearch(message);
            } else {
                await this.performChat(message);
            }
        } catch (error) {
            console.error('Error:', error);
            this.showError('An error occurred while processing your request. Please try again.');
        } finally {
            this.hideLoading();
        }
    }

    async performChat(message) {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                message: message,
                conversationId: this.conversationId,
                includeHistory: true
            })
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Failed to get response');
        }

        const data = await response.json();
        this.addAssistantMessage(data.response, data.sources);
        this.updateSidebar(data.sources);
        this.conversationId = data.conversationId;
    }

    async performSearch(query) {
        const response = await fetch('/api/search', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                query: query,
                options: { top: 10 }
            })
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Failed to perform search');
        }

        const data = await response.json();
        this.addSearchResults(data.results, data.query);
        this.updateSidebar(data.results);
    }

    addUserMessage(content) {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message user-message';
        
        const timestamp = this.formatTimestamp(new Date());
        
        messageDiv.innerHTML = `
            <div class="message-content">
                ${this.escapeHtml(content)}
                <div class="message-timestamp">${timestamp}</div>
            </div>
        `;
        
        this.chatMessages.appendChild(messageDiv);
        this.scrollToBottom();
    }

    addAssistantMessage(content, sources = []) {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message assistant-message';
        
        const timestamp = this.formatTimestamp(new Date());
        let sourcesHtml = '';
        
        if (sources && sources.length > 0) {
            sourcesHtml = `
                <div class="message-sources">
                    <strong><i class="fas fa-book"></i> Sources (${sources.length}):</strong>
                    ${sources.slice(0, 3).map(source => `
                        <div class="source-item">
                            <div class="source-title">${this.escapeHtml(source.title || 'Untitled')}</div>
                            <div class="source-content">${this.escapeHtml(this.truncateText(source.content, 150))}</div>
                            <div class="source-score">Relevance: ${Math.round(source.score * 100)}%</div>
                        </div>
                    `).join('')}
                    ${sources.length > 3 ? `<p><em>and ${sources.length - 3} more sources...</em></p>` : ''}
                </div>
            `;
        }
        
        messageDiv.innerHTML = `
            <div class="message-content">
                ${this.formatMessageContent(content)}
                ${sourcesHtml}
                <div class="message-timestamp">${timestamp}</div>
            </div>
        `;
        
        this.chatMessages.appendChild(messageDiv);
        this.scrollToBottom();
    }

    addSearchResults(results, query) {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message assistant-message';
        
        const timestamp = this.formatTimestamp(new Date());
        
        let content = `<strong>Search Results for "${this.escapeHtml(query)}"</strong><br><br>`;
        
        if (results.length === 0) {
            content += `<p><i class="fas fa-search"></i> No documents found matching your search criteria.</p>`;
        } else {
            content += `<p><i class="fas fa-file-alt"></i> Found ${results.length} relevant document${results.length > 1 ? 's' : ''}:</p>`;
            content += `
                <div class="message-sources">
                    ${results.map((result, index) => `
                        <div class="source-item">
                            <div class="source-title">${index + 1}. ${this.escapeHtml(result.title || 'Untitled')}</div>
                            <div class="source-content">${this.escapeHtml(this.truncateText(result.content, 200))}</div>
                            <div class="source-score">Relevance: ${Math.round(result.score * 100)}%</div>
                        </div>
                    `).join('')}
                </div>
            `;
        }
        
        messageDiv.innerHTML = `
            <div class="message-content">
                ${content}
                <div class="message-timestamp">${timestamp}</div>
            </div>
        `;
        
        this.chatMessages.appendChild(messageDiv);
        this.scrollToBottom();
    }

    updateSidebar(sources) {
        if (!sources || sources.length === 0) {
            this.sidebarContent.innerHTML = '<p class="no-sources">No sources found for this query.</p>';
            return;
        }

        const sourcesHtml = sources.map((source, index) => `
            <div class="source-item">
                <div class="source-title">
                    <i class="fas fa-file-alt"></i>
                    ${this.escapeHtml(source.title || `Document ${index + 1}`)}
                </div>
                <div class="source-content">
                    ${this.formatHighlights(source.highlights || [source.content])}
                </div>
                <div class="source-score">
                    <i class="fas fa-chart-bar"></i>
                    Relevance: ${Math.round(source.score * 100)}%
                </div>
                ${source.metadata && Object.keys(source.metadata).length > 0 ? `
                    <div class="source-metadata">
                        ${Object.entries(source.metadata).slice(0, 3).map(([key, value]) => 
                            `<small><strong>${this.escapeHtml(key)}:</strong> ${this.escapeHtml(String(value))}</small>`
                        ).join('<br>')}
                    </div>
                ` : ''}
            </div>
        `).join('');

        this.sidebarContent.innerHTML = `
            <div class="sources-header">
                <h4><i class="fas fa-list"></i> All Sources (${sources.length})</h4>
            </div>
            ${sourcesHtml}
        `;
    }

    formatMessageContent(content) {
        // Convert markdown-like formatting to HTML
        return content
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/```([\s\S]*?)```/g, '<pre><code>$1</code></pre>')
            .replace(/`(.*?)`/g, '<code>$1</code>')
            .replace(/\n\n/g, '</p><p>')
            .replace(/\n/g, '<br>')
            .replace(/^(.*)$/, '<p>$1</p>');
    }

    formatHighlights(highlights) {
        if (!highlights || highlights.length === 0) return '';
        
        return highlights.slice(0, 2).map(highlight => 
            `<div class="highlight">${highlight}</div>`
        ).join('');
    }

    escapeHtml(text) {
        const map = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        };
        return text.replace(/[&<>"']/g, m => map[m]);
    }

    truncateText(text, maxLength = 200) {
        if (text.length <= maxLength) return text;
        return text.substring(0, maxLength) + '...';
    }

    scrollToBottom() {
        setTimeout(() => {
            this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
        }, 100);
    }
}

// Initialize the application when the DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new AzureAISearchChat();
});

// Add some CSS for highlights and metadata
const additionalStyles = `
    .highlight {
        margin: 4px 0;
        padding: 8px;
        background: #f8f9fa;
        border-left: 3px solid #4a90e2;
        border-radius: 4px;
        font-size: 13px;
    }
    
    .source-metadata {
        margin-top: 8px;
        padding-top: 8px;
        border-top: 1px solid #e9ecef;
        font-size: 12px;
        color: #666;
    }
    
    .sources-header {
        margin-bottom: 16px;
        padding-bottom: 12px;
        border-bottom: 2px solid #e9ecef;
    }
    
    .sources-header h4 {
        color: #333;
        font-size: 16px;
        display: flex;
        align-items: center;
        gap: 8px;
    }
    
    pre {
        background: #f8f9fa;
        padding: 12px;
        border-radius: 6px;
        overflow-x: auto;
        margin: 8px 0;
    }
    
    code {
        background: #f8f9fa;
        padding: 2px 6px;
        border-radius: 3px;
        font-family: 'Monaco', 'Consolas', monospace;
        font-size: 13px;
    }
`;

// Inject additional styles
const styleSheet = document.createElement('style');
styleSheet.textContent = additionalStyles;
document.head.appendChild(styleSheet);
