import sqlite3
from datetime import datetime
import json

DB_PATH = 'lottery.db'

def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_connection()
    cursor = conn.cursor()
    
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS activities (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            code TEXT UNIQUE NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS prizes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            activity_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            count INTEGER NOT NULL DEFAULT 1,
            level INTEGER DEFAULT 0,
            FOREIGN KEY (activity_id) REFERENCES activities (id)
        )
    ''')
    
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS participants (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            activity_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            phone TEXT,
            number TEXT,
            is_winner INTEGER DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (activity_id) REFERENCES activities (id)
        )
    ''')
    
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS winners (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            activity_id INTEGER NOT NULL,
            participant_id INTEGER NOT NULL,
            prize_id INTEGER NOT NULL,
            prize_name TEXT NOT NULL,
            winner_name TEXT NOT NULL,
            winner_phone TEXT,
            winner_number TEXT,
            draw_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (activity_id) REFERENCES activities (id),
            FOREIGN KEY (participant_id) REFERENCES participants (id),
            FOREIGN KEY (prize_id) REFERENCES prizes (id)
        )
    ''')
    
    conn.commit()
    conn.close()

class Activity:
    @staticmethod
    def create(name, code):
        conn = get_connection()
        cursor = conn.cursor()
        try:
            cursor.execute(
                'INSERT INTO activities (name, code) VALUES (?, ?)',
                (name, code)
            )
            activity_id = cursor.lastrowid
            conn.commit()
            return activity_id
        except sqlite3.IntegrityError:
            conn.rollback()
            return None
        finally:
            conn.close()
    
    @staticmethod
    def get_by_code(code):
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute('SELECT * FROM activities WHERE code = ?', (code,))
        row = cursor.fetchone()
        conn.close()
        if row:
            return dict(row)
        return None
    
    @staticmethod
    def get_by_id(activity_id):
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute('SELECT * FROM activities WHERE id = ?', (activity_id,))
        row = cursor.fetchone()
        conn.close()
        if row:
            return dict(row)
        return None
    
    @staticmethod
    def get_all():
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute('SELECT * FROM activities ORDER BY created_at DESC')
        rows = cursor.fetchall()
        conn.close()
        return [dict(row) for row in rows]

class Prize:
    @staticmethod
    def create(activity_id, name, count, level=0):
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute(
            'INSERT INTO prizes (activity_id, name, count, level) VALUES (?, ?, ?, ?)',
            (activity_id, name, count, level)
        )
        prize_id = cursor.lastrowid
        conn.commit()
        conn.close()
        return prize_id
    
    @staticmethod
    def get_by_activity(activity_id):
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute('SELECT * FROM prizes WHERE activity_id = ? ORDER BY level', (activity_id,))
        rows = cursor.fetchall()
        conn.close()
        return [dict(row) for row in rows]
    
    @staticmethod
    def get_remaining_count(prize_id):
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute('SELECT count FROM prizes WHERE id = ?', (prize_id,))
        row = cursor.fetchone()
        total = row['count'] if row else 0
        cursor.execute('SELECT COUNT(*) as cnt FROM winners WHERE prize_id = ?', (prize_id,))
        used_row = cursor.fetchone()
        used = used_row['cnt'] if used_row else 0
        conn.close()
        return total - used
    
    @staticmethod
    def get_by_id(prize_id):
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute('SELECT * FROM prizes WHERE id = ?', (prize_id,))
        row = cursor.fetchone()
        conn.close()
        if row:
            return dict(row)
        return None

class Participant:
    @staticmethod
    def create(activity_id, name, phone=None, number=None):
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute(
            'INSERT INTO participants (activity_id, name, phone, number) VALUES (?, ?, ?, ?)',
            (activity_id, name, phone, number)
        )
        participant_id = cursor.lastrowid
        conn.commit()
        conn.close()
        return participant_id
    
    @staticmethod
    def get_by_activity(activity_id, only_available=False):
        conn = get_connection()
        cursor = conn.cursor()
        if only_available:
            cursor.execute(
                'SELECT * FROM participants WHERE activity_id = ? AND is_winner = 0 ORDER BY created_at',
                (activity_id,)
            )
        else:
            cursor.execute(
                'SELECT * FROM participants WHERE activity_id = ? ORDER BY created_at',
                (activity_id,)
            )
        rows = cursor.fetchall()
        conn.close()
        return [dict(row) for row in rows]
    
    @staticmethod
    def get_by_id(participant_id):
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute('SELECT * FROM participants WHERE id = ?', (participant_id,))
        row = cursor.fetchone()
        conn.close()
        if row:
            return dict(row)
        return None
    
    @staticmethod
    def mark_as_winner(participant_id):
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute(
            'UPDATE participants SET is_winner = 1 WHERE id = ?',
            (participant_id,)
        )
        conn.commit()
        conn.close()
    
    @staticmethod
    def reset_all(activity_id):
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute(
            'UPDATE participants SET is_winner = 0 WHERE activity_id = ?',
            (activity_id,)
        )
        conn.commit()
        conn.close()

class Winner:
    @staticmethod
    def create(activity_id, participant_id, prize_id, prize_name, winner_name, winner_phone=None, winner_number=None):
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute(
            '''INSERT INTO winners (activity_id, participant_id, prize_id, prize_name, winner_name, winner_phone, winner_number) 
             VALUES (?, ?, ?, ?, ?, ?, ?)''',
            (activity_id, participant_id, prize_id, prize_name, winner_name, winner_phone, winner_number)
        )
        winner_id = cursor.lastrowid
        conn.commit()
        conn.close()
        return winner_id
    
    @staticmethod
    def get_by_activity(activity_id):
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute(
            'SELECT * FROM winners WHERE activity_id = ? ORDER BY draw_time DESC',
            (activity_id,)
        )
        rows = cursor.fetchall()
        conn.close()
        return [dict(row) for row in rows]
    
    @staticmethod
    def delete_by_activity(activity_id):
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute('DELETE FROM winners WHERE activity_id = ?', (activity_id,))
        conn.commit()
        conn.close()
    
    @staticmethod
    def get_all():
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute('SELECT * FROM winners ORDER BY draw_time DESC')
        rows = cursor.fetchall()
        conn.close()
        return [dict(row) for row in rows]
