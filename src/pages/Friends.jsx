import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  UserCheck,
  UserPlus,
  MessageCircle,
  Video,
  UserMinus,
  MoreVertical,
  Check,
  X,
  Users,
  Loader2,
  Send,
  UserX
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useNotification } from '../context/NotificationContext';

export default function Friends() {
  const { showToast } = useNotification();
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'requests' | 'find'
  const [friends, setFriends] = useState([]);
  const [requests, setRequests] = useState([]);
  const [discoverableUsers, setDiscoverableUsers] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [chatUser, setChatUser] = useState(null);
  const [chatMessage, setChatMessage] = useState('');
  const [chatHistory, setChatHistory] = useState([]);

  // Load current logged in user from localStorage
  const currentUser = (() => {
    try {
      const stored = localStorage.getItem('signsetu-user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  })();

  const currentUserEmail = currentUser?.email || 'tayush2601@gmail.com';
  const currentUserName = currentUser?.name || 'Ayush Tiwari';
  const currentUserAvatar = currentUser?.avatar || '';

  // Fetch real data from MongoDB
  const fetchFriendsData = async () => {
    try {
      setIsLoading(true);
      const res = await fetch(`/api/friends?userEmail=${encodeURIComponent(currentUserEmail)}&search=${encodeURIComponent(searchQuery)}`);
      if (res.ok) {
        const data = await res.json();
        setFriends(data.friends || []);
        setRequests(data.requests || []);
        setDiscoverableUsers(data.discoverableUsers || []);
      }
    } catch (err) {
      console.error('Failed to load friends data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchFriendsData();
  }, [currentUserEmail, searchQuery]);

  // Send a real friend request
  const handleSendRequest = async (recipient) => {
    try {
      setActionLoadingId(recipient.id);
      const res = await fetch('/api/friends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requesterEmail: currentUserEmail,
          requesterName: currentUserName,
          requesterAvatar: currentUserAvatar,
          recipientEmail: recipient.email,
          recipientName: recipient.name,
          recipientAvatar: recipient.avatar || ''
        })
      });

      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to send friend request.', 'error');
        return;
      }

      showToast(`Friend request sent to ${recipient.name}!`, 'success');
      // Mark as pending locally
      setDiscoverableUsers(prev =>
        prev.map(u => (u.id === recipient.id ? { ...u, isPendingSent: true } : u))
      );
    } catch (err) {
      showToast('Error sending friend request.', 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  // Accept or decline request
  const handleRequestAction = async (requestId, action, friendName) => {
    try {
      setActionLoadingId(requestId);
      const res = await fetch('/api/friends', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, action })
      });

      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || `Failed to ${action} request.`, 'error');
        return;
      }

      showToast(action === 'accept' ? `Accepted ${friendName}'s request!` : 'Friend request declined.', 'success');
      fetchFriendsData();
    } catch (err) {
      showToast('Error handling request.', 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  // Remove Friend
  const handleRemoveFriend = async (friendshipId, friendName) => {
    if (!window.confirm(`Are you sure you want to remove ${friendName} from your friends?`)) return;
    try {
      const res = await fetch('/api/friends', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ friendshipId })
      });
      if (res.ok) {
        showToast(`${friendName} removed from friends.`, 'info');
        setFriends(prev => prev.filter(f => f.friendshipId !== friendshipId));
      }
    } catch {
      showToast('Error removing friend.', 'error');
    }
  };

  // Open Direct Message modal and fetch live messages from MongoDB
  const fetchChatMessages = async (targetFriend) => {
    if (!targetFriend || !currentUserEmail) return;
    try {
      const res = await fetch(`/api/messages?user1=${encodeURIComponent(currentUserEmail)}&user2=${encodeURIComponent(targetFriend.email)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.messages && data.messages.length > 0) {
          const formatted = data.messages.map(m => ({
            sender: m.senderEmail.toLowerCase() === currentUserEmail.toLowerCase() ? 'You' : (m.senderName || targetFriend.name),
            senderEmail: m.senderEmail,
            text: m.text,
            time: new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }));
          setChatHistory(formatted);
          return;
        }
      }
      // If no messages yet, show friendly prompt
      setChatHistory([
        { sender: targetFriend.name, text: `Hey ${currentUserName}! Let's practice sign language together.`, time: 'Just now' }
      ]);
    } catch (err) {
      console.error('Failed to load chat history:', err);
    }
  };

  const handleOpenChat = (friend) => {
    setChatUser(friend);
    fetchChatMessages(friend);
  };

  // Poll for new messages every 3 seconds while chat modal is open
  useEffect(() => {
    if (!chatUser) return;
    const interval = setInterval(() => {
      fetchChatMessages(chatUser);
    }, 3000);
    return () => clearInterval(interval);
  }, [chatUser, currentUserEmail]);

  const handleSendMessage = async () => {
    if (!chatMessage.trim() || !chatUser) return;
    const textToSend = chatMessage.trim();
    setChatMessage('');

    // Optimistic UI update
    const optimisticMsg = { sender: 'You', text: textToSend, time: 'Just now' };
    setChatHistory(prev => [...prev, optimisticMsg]);

    try {
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderEmail: currentUserEmail,
          senderName: currentUserName,
          senderAvatar: currentUserAvatar,
          recipientEmail: chatUser.email,
          recipientName: chatUser.name,
          text: textToSend
        })
      });

      if (!res.ok) {
        const errData = await res.json();
        showToast(errData.error || 'Failed to deliver message.', 'error');
        return;
      }

      // Also trigger topbar notification for the recipient
      fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientEmail: chatUser.email,
          senderEmail: currentUserEmail,
          senderName: currentUserName,
          senderAvatar: currentUserAvatar,
          type: 'message',
          title: 'New Message',
          message: `${currentUserName}: ${textToSend.substring(0, 45)}${textToSend.length > 45 ? '...' : ''}`
        })
      }).catch(() => {});

      showToast('Message sent!', 'success');
      fetchChatMessages(chatUser);
    } catch (err) {
      showToast('Error sending message. Check connection.', 'error');
    }
  };

  const filteredFriends = friends.filter(f =>
    f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    f.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="friends-page" style={{ padding: '0.75rem', height: 'calc(100vh - 100px)', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      
      {/* Top Header */}
      <div className="glass-card" style={{ padding: '1rem 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800, color: 'var(--color-primary)' }}>SignSetu Friends</h2>
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
            Connect with real learners, practice signs via live rooms, and send messages.
          </p>
        </div>
        <div className="search-bar" style={{ background: 'var(--color-bg-card, rgba(79,62,52,0.06))', width: '280px', maxWidth: '100%', display: 'flex', alignItems: 'center', padding: '0.5rem 1rem', borderRadius: '12px', border: '1px solid var(--color-border, rgba(79,62,52,0.1))' }}>
          <Search size={18} color="var(--color-text-muted)" style={{ marginRight: '0.5rem' }} />
          <input
            type="text"
            placeholder="Search friends or members..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ background: 'none', border: 'none', outline: 'none', width: '100%', fontSize: '0.9rem', color: 'var(--color-text-main)' }}
          />
        </div>
      </div>

      <div className="friends-layout" style={{ display: 'flex', gap: '1.25rem', flex: 1, overflow: 'hidden' }}>
        
        {/* Left Sidebar Layout */}
        <div className="friends-sidebar" style={{ width: '240px', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="glass-card" style={{ padding: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            <button
              className={`btn ${activeTab === 'all' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ justifyContent: 'flex-start', padding: '0.65rem 0.85rem', borderRadius: '10px' }}
              onClick={() => setActiveTab('all')}
            >
              <UserCheck size={18} style={{ marginRight: '0.5rem' }} /> All Friends
              <span style={{ marginLeft: 'auto', background: activeTab === 'all' ? 'rgba(255,255,255,0.25)' : 'rgba(79,62,52,0.1)', padding: '2px 8px', borderRadius: '50px', fontSize: '0.75rem', fontWeight: 700 }}>
                {friends.length}
              </span>
            </button>

            <button
              className={`btn ${activeTab === 'requests' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ justifyContent: 'flex-start', padding: '0.65rem 0.85rem', borderRadius: '10px' }}
              onClick={() => setActiveTab('requests')}
            >
              <UserPlus size={18} style={{ marginRight: '0.5rem' }} /> Requests
              {requests.length > 0 && (
                <span style={{ marginLeft: 'auto', background: '#FF3B30', color: '#FFF', padding: '2px 8px', borderRadius: '50px', fontSize: '0.75rem', fontWeight: 800 }}>
                  {requests.length}
                </span>
              )}
            </button>

            <button
              className={`btn ${activeTab === 'find' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ justifyContent: 'flex-start', padding: '0.65rem 0.85rem', borderRadius: '10px' }}
              onClick={() => setActiveTab('find')}
            >
              <Users size={18} style={{ marginRight: '0.5rem' }} /> Discover Users
              <span style={{ marginLeft: 'auto', background: 'rgba(79,62,52,0.1)', padding: '2px 8px', borderRadius: '50px', fontSize: '0.75rem' }}>
                {discoverableUsers.length}
              </span>
            </button>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="glass-card" style={{ flex: 1, overflowY: 'auto', padding: '1.5rem', borderRadius: '20px' }}>
          
          {isLoading ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '0.75rem', color: 'var(--color-text-muted)' }}>
              <Loader2 className="animate-spin" size={32} />
              <span>Loading real community data...</span>
            </div>
          ) : (
            <>
              {/* TAB 1: ALL FRIENDS */}
              {activeTab === 'all' && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', borderBottom: '1px solid var(--color-border, rgba(79,62,52,0.1))', paddingBottom: '0.75rem' }}>
                    <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, color: 'var(--color-primary)' }}>Your Friends</h3>
                    <span style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>{friends.length} Connected</span>
                  </div>
                  
                  {filteredFriends.length > 0 ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1rem' }}>
                      {filteredFriends.map(friend => (
                        <div key={friend.id} style={{ padding: '1.25rem', border: '1px solid var(--color-border, rgba(79,62,52,0.12))', borderRadius: '16px', background: 'var(--color-bg-card, rgba(255,255,255,0.6))', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginBottom: '1rem' }}>
                            <div style={{ position: 'relative' }}>
                              <img
                                src={friend.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${friend.name}`}
                                alt={friend.name}
                                style={{ width: 54, height: 54, borderRadius: '50%', objectFit: 'cover', background: '#EEE' }}
                              />
                              <div style={{ position: 'absolute', bottom: 1, right: 1, width: 12, height: 12, background: '#22C55E', borderRadius: '50%', border: '2px solid #FFF' }}></div>
                            </div>
                            <div style={{ overflow: 'hidden' }}>
                              <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-text-main)', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>{friend.name}</h4>
                              <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>{friend.email}</div>
                              <span style={{ display: 'inline-block', fontSize: '0.72rem', color: '#166534', background: '#DCFCE7', padding: '1px 8px', borderRadius: '10px', marginTop: '0.2rem' }}>Online</span>
                            </div>
                          </div>

                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button
                              className="btn btn-primary"
                              onClick={() => handleOpenChat(friend)}
                              style={{ flex: 1, padding: '0.45rem', fontSize: '0.85rem', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem' }}
                            >
                              <MessageCircle size={15} /> Message
                            </button>
                            <Link
                              to="/community"
                              className="btn btn-secondary"
                              style={{ flex: 1, padding: '0.45rem', fontSize: '0.85rem', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', textDecoration: 'none' }}
                            >
                              <Video size={15} /> Practice Room
                            </Link>
                            <button
                              className="btn btn-secondary"
                              onClick={() => handleRemoveFriend(friend.friendshipId, friend.name)}
                              style={{ width: '38px', padding: '0.45rem', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                              title="Remove Friend"
                            >
                              <UserMinus size={15} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: 'var(--color-text-muted)' }}>
                      <UserX size={56} style={{ opacity: 0.3, marginBottom: '0.75rem' }} />
                      <h4 style={{ margin: '0 0 0.5rem', color: 'var(--color-text-main)', fontWeight: 700 }}>No Friends Added Yet</h4>
                      <p style={{ margin: '0 auto 1.25rem', maxWidth: '380px', fontSize: '0.88rem' }}>
                        Connect with real registered members on SignSetu by searching and sending friend requests in the <strong>Discover Users</strong> tab.
                      </p>
                      <button className="btn btn-primary" onClick={() => setActiveTab('find')} style={{ borderRadius: '10px', padding: '0.55rem 1.25rem' }}>
                        <Users size={16} style={{ marginRight: '0.4rem' }} /> Discover Registered Users
                      </button>
                    </div>
                  )}
                </motion.div>
              )}

              {/* TAB 2: REQUESTS */}
              {activeTab === 'requests' && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', borderBottom: '1px solid var(--color-border, rgba(79,62,52,0.1))', paddingBottom: '0.75rem' }}>
                    <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, color: 'var(--color-primary)' }}>Pending Friend Requests</h3>
                    <span style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>{requests.length} Pending</span>
                  </div>
                  
                  {requests.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      {requests.map(req => (
                        <div key={req.id} style={{ padding: '0.85rem 1.25rem', border: '1px solid var(--color-border, rgba(79,62,52,0.12))', borderRadius: '14px', background: 'var(--color-bg-card, rgba(255,255,255,0.6))', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                            <img
                              src={req.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${req.name}`}
                              alt={req.name}
                              style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover' }}
                            />
                            <div>
                              <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: 'var(--color-text-main)' }}>{req.name}</h4>
                              <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>{req.email}</div>
                            </div>
                          </div>

                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button
                              className="btn btn-secondary"
                              onClick={() => handleRequestAction(req.id, 'reject', req.name)}
                              disabled={actionLoadingId === req.id}
                              style={{ padding: '0.45rem 0.85rem', borderRadius: '8px', fontSize: '0.82rem' }}
                            >
                              <X size={15} style={{ marginRight: '0.25rem' }} /> Decline
                            </button>
                            <button
                              className="btn btn-primary"
                              onClick={() => handleRequestAction(req.id, 'accept', req.name)}
                              disabled={actionLoadingId === req.id}
                              style={{ padding: '0.45rem 1rem', borderRadius: '8px', fontSize: '0.82rem' }}
                            >
                              {actionLoadingId === req.id ? <Loader2 className="animate-spin" size={15} /> : <><Check size={15} style={{ marginRight: '0.25rem' }} /> Accept</>}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: 'var(--color-text-muted)' }}>
                      <UserCheck size={52} style={{ opacity: 0.3, marginBottom: '0.75rem' }} />
                      <h4 style={{ margin: '0 0 0.5rem', color: 'var(--color-text-main)', fontWeight: 700 }}>No Pending Requests</h4>
                      <p style={{ margin: 0, fontSize: '0.88rem' }}>When someone sends you a friend request, it will appear here in real time.</p>
                    </div>
                  )}
                </motion.div>
              )}

              {/* TAB 3: DISCOVER USERS */}
              {activeTab === 'find' && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', borderBottom: '1px solid var(--color-border, rgba(79,62,52,0.1))', paddingBottom: '0.75rem' }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, color: 'var(--color-primary)' }}>Registered SignSetu Community</h3>
                      <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--color-text-muted)' }}>
                        All real registered users in the database. Send requests to connect.
                      </p>
                    </div>
                  </div>

                  {discoverableUsers.length > 0 ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
                      {discoverableUsers.map(user => (
                        <div key={user.id} style={{ padding: '1.15rem', border: '1px solid var(--color-border, rgba(79,62,52,0.12))', borderRadius: '14px', background: 'var(--color-bg-card, rgba(255,255,255,0.6))', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', overflow: 'hidden' }}>
                            <img
                              src={user.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${user.name}`}
                              alt={user.name}
                              style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover', background: '#EEE' }}
                            />
                            <div style={{ overflow: 'hidden' }}>
                              <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: 'var(--color-text-main)', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>{user.name}</h4>
                              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>{user.email}</div>
                            </div>
                          </div>

                          <div>
                            {user.isFriend ? (
                              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#166534', background: '#DCFCE7', padding: '0.35rem 0.65rem', borderRadius: '8px' }}>
                                Friends ✓
                              </span>
                            ) : user.isPendingSent ? (
                              <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-primary)', background: 'rgba(79,62,52,0.08)', padding: '0.35rem 0.65rem', borderRadius: '8px' }}>
                                Requested
                              </span>
                            ) : (
                              <button
                                className="btn btn-primary"
                                onClick={() => handleSendRequest(user)}
                                disabled={actionLoadingId === user.id}
                                style={{ padding: '0.4rem 0.75rem', borderRadius: '8px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                              >
                                {actionLoadingId === user.id ? <Loader2 className="animate-spin" size={14} /> : <><UserPlus size={14} /> Add Friend</>}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: 'var(--color-text-muted)' }}>
                      <Users size={52} style={{ opacity: 0.3, marginBottom: '0.75rem' }} />
                      <h4 style={{ margin: '0 0 0.5rem', color: 'var(--color-text-main)', fontWeight: 700 }}>No Other Registered Users</h4>
                      <p style={{ margin: 0, fontSize: '0.88rem' }}>When new members register on SignSetu, they will automatically be discoverable here.</p>
                    </div>
                  )}
                </motion.div>
              )}
            </>
          )}

        </div>
      </div>

      {/* Direct Message Chat Modal */}
      <AnimatePresence>
        {chatUser && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100 }}>
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card"
              style={{
                width: '450px',
                maxWidth: '92%',
                borderRadius: '20px',
                background: 'var(--color-bg-surface, #F5EFEB)',
                border: '1px solid var(--color-border, rgba(79,62,52,0.15))',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                height: '520px'
              }}
            >
              {/* Header */}
              <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--color-border, rgba(79,62,52,0.1))', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <img
                    src={chatUser.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${chatUser.name}`}
                    alt={chatUser.name}
                    style={{ width: 36, height: 36, borderRadius: '50%' }}
                  />
                  <div>
                    <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: 'var(--color-text-main)' }}>{chatUser.name}</h4>
                    <span style={{ fontSize: '0.72rem', color: '#166534' }}>Active Now</span>
                  </div>
                </div>
                <button
                  onClick={() => setChatUser(null)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)' }}
                >
                  <X size={20} />
                </button>
              </div>

              {/* Chat Message List */}
              <div style={{ flex: 1, padding: '1rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {chatHistory.map((msg, i) => (
                  <div
                    key={i}
                    style={{
                      alignSelf: msg.sender === 'You' ? 'flex-end' : 'flex-start',
                      maxWidth: '75%',
                      background: msg.sender === 'You' ? 'var(--color-primary)' : 'var(--color-bg-card, #FFF)',
                      color: msg.sender === 'You' ? '#FFF' : 'var(--color-text-main)',
                      padding: '0.65rem 0.9rem',
                      borderRadius: '14px',
                      fontSize: '0.85rem',
                      boxShadow: '0 2px 6px rgba(0,0,0,0.04)',
                      border: msg.sender === 'You' ? 'none' : '1px solid var(--color-border, rgba(79,62,52,0.1))'
                    }}
                  >
                    <div>{msg.text}</div>
                    <div style={{ fontSize: '0.68rem', marginTop: '0.2rem', textAlign: 'right', opacity: 0.7 }}>{msg.time}</div>
                  </div>
                ))}
              </div>

              {/* Input Area */}
              <div style={{ padding: '0.75rem 1rem', borderTop: '1px solid var(--color-border, rgba(79,62,52,0.1))', display: 'flex', gap: '0.5rem', background: 'var(--color-bg-card, rgba(255,255,255,0.4))' }}>
                <input
                  type="text"
                  placeholder={`Message ${chatUser.name}...`}
                  value={chatMessage}
                  onChange={(e) => setChatMessage(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                  style={{ flex: 1, padding: '0.55rem 0.85rem', borderRadius: '10px', border: '1px solid var(--color-border, rgba(79,62,52,0.15))', outline: 'none', fontSize: '0.88rem' }}
                />
                <button
                  className="btn btn-primary"
                  onClick={handleSendMessage}
                  style={{ padding: '0.55rem 0.85rem', borderRadius: '10px' }}
                >
                  <Send size={16} />
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <style>{`
        .animate-spin {
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
