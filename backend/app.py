from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
import io
import openpyxl
from openpyxl.styles import Font, Alignment
import random
import string
from datetime import datetime
import os

from models import init_db, Activity, Prize, Participant, Winner

app = Flask(__name__)
CORS(app, supports_credentials=True)

init_db()

def generate_random_code(length=6):
    return ''.join(random.choices(string.ascii_uppercase + string.digits, k=length))

@app.route('/api/activities', methods=['GET'])
def get_activities():
    activities = Activity.get_all()
    return jsonify(activities)

@app.route('/api/activities', methods=['POST'])
def create_activity():
    data = request.json
    name = data.get('name')
    if not name:
        return jsonify({'error': '活动名称不能为空'}), 400
    
    prizes = data.get('prizes', [])
    if not prizes:
        return jsonify({'error': '至少需要设置一个奖品'}), 400
    
    code = generate_random_code()
    while Activity.get_by_code(code):
        code = generate_random_code()
    
    activity_id = Activity.create(name, code)
    if not activity_id:
        return jsonify({'error': '创建活动失败'}), 500
    
    for prize in prizes:
        Prize.create(
            activity_id,
            prize.get('name'),
            prize.get('count', 1),
            prize.get('level', 0)
        )
    
    return jsonify({'id': activity_id, 'code': code, 'name': name}), 201

@app.route('/api/activities/<code>', methods=['GET'])
def get_activity(code):
    activity = Activity.get_by_code(code)
    if not activity:
        return jsonify({'error': '活动不存在'}), 404
    
    prizes = Prize.get_by_activity(activity['id'])
    return jsonify({'activity': activity, 'prizes': prizes})

@app.route('/api/activities/<activity_id>/prizes', methods=['GET'])
def get_prizes(activity_id):
    prizes = Prize.get_by_activity(int(activity_id))
    result = []
    for prize in prizes:
        remaining = Prize.get_remaining_count(prize['id'])
        prize['remaining'] = remaining
        result.append(prize)
    return jsonify(result)

@app.route('/api/activities/<activity_id>/participants', methods=['GET'])
def get_participants(activity_id):
    only_available = request.args.get('available', 'false').lower() == 'true'
    participants = Participant.get_by_activity(int(activity_id), only_available)
    return jsonify(participants)

@app.route('/api/activities/<activity_id>/participants', methods=['POST'])
def add_participant(activity_id):
    data = request.json
    name = data.get('name')
    phone = data.get('phone')
    number = data.get('number')
    
    if not name:
        return jsonify({'error': '姓名不能为空'}), 400
    
    participant_id = Participant.create(int(activity_id), name, phone, number)
    return jsonify({'id': participant_id, 'name': name}), 201

@app.route('/api/activities/<activity_id>/import', methods=['POST'])
def import_participants(activity_id):
    if 'file' not in request.files:
        return jsonify({'error': '没有上传文件'}), 400
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': '没有选择文件'}), 400
    
    try:
        wb = openpyxl.load_workbook(file)
        ws = wb.active
        
        imported = 0
        for row in ws.iter_rows(min_row=2):
            name = row[0].value
            phone = row[1].value if len(row) > 1 else None
            number = row[2].value if len(row) > 2 else None
            
            if name:
                Participant.create(int(activity_id), str(name), str(phone) if phone else None, str(number) if number else None)
                imported += 1
        
        return jsonify({'imported': imported})
    except Exception as e:
        return jsonify({'error': f'导入失败: {str(e)}'}), 500

@app.route('/api/activities/<activity_id>/draw', methods=['POST'])
def draw_winner(activity_id):
    data = request.json
    prize_id = data.get('prize_id')
    count = data.get('count', 1)
    
    if not prize_id:
        return jsonify({'error': '请选择奖品'}), 400
    
    activity_id = int(activity_id)
    prize_id = int(prize_id)
    
    prize = Prize.get_by_id(prize_id)
    if not prize or prize['activity_id'] != activity_id:
        return jsonify({'error': '奖品不存在'}), 404
    
    remaining = Prize.get_remaining_count(prize_id)
    if remaining < count:
        return jsonify({'error': f'奖品剩余数量不足，剩余: {remaining}'}), 400
    
    available_participants = Participant.get_by_activity(activity_id, only_available=True)
    if len(available_participants) < count:
        return jsonify({'error': f'可抽奖人数不足，剩余: {len(available_participants)}'}), 400
    
    winners = []
    random.shuffle(available_participants)
    selected = available_participants[:count]
    
    for participant in selected:
        winner_id = Winner.create(
            activity_id,
            participant['id'],
            prize_id,
            prize['name'],
            participant['name'],
            participant['phone'],
            participant['number']
        )
        Participant.mark_as_winner(participant['id'])
        winners.append({
            'id': winner_id,
            'participant_id': participant['id'],
            'name': participant['name'],
            'phone': participant['phone'],
            'number': participant['number'],
            'prize_name': prize['name']
        })
    
    return jsonify({'winners': winners})

@app.route('/api/activities/<activity_id>/winners', methods=['GET'])
def get_winners(activity_id):
    winners = Winner.get_by_activity(int(activity_id))
    return jsonify(winners)

@app.route('/api/activities/<activity_id>/reset', methods=['POST'])
def reset_activity(activity_id):
    activity_id = int(activity_id)
    Participant.reset_all(activity_id)
    Winner.delete_by_activity(activity_id)
    return jsonify({'success': True})

@app.route('/api/winners', methods=['GET'])
def get_all_winners():
    winners = Winner.get_all()
    return jsonify(winners)

@app.route('/api/winners', methods=['POST'])
def add_winner_manually():
    data = request.json
    activity_id = data.get('activity_id')
    name = data.get('name')
    phone = data.get('phone')
    prize_name = data.get('prize_name')
    
    if not all([activity_id, name, prize_name]):
        return jsonify({'error': '缺少必要信息'}), 400
    
    participant_id = Participant.create(int(activity_id), name, phone)
    Participant.mark_as_winner(participant_id)
    
    winner_id = Winner.create(
        int(activity_id),
        participant_id,
        0,
        prize_name,
        name,
        phone
    )
    
    return jsonify({'id': winner_id, 'success': True}), 201

@app.route('/api/activities/<activity_id>/export', methods=['GET'])
def export_winners(activity_id):
    winners = Winner.get_by_activity(int(activity_id))
    
    output = io.BytesIO()
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = '中奖记录'
    
    headers = ['姓名', '手机号', '编号', '奖品', '抽奖时间']
    ws.append(headers)
    
    for cell in ws[1]:
        cell.font = Font(bold=True)
        cell.alignment = Alignment(horizontal='center')
    
    for winner in winners:
        ws.append([
            winner['winner_name'],
            winner['winner_phone'] or '',
            winner['winner_number'] or '',
            winner['prize_name'],
            winner['draw_time']
        ])
    
    wb.save(output)
    output.seek(0)
    
    return send_file(
        output,
        as_attachment=True,
        download_name=f'中奖记录_{datetime.now().strftime("%Y%m%d_%H%M%S")}.xlsx',
        mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    )

@app.route('/api/participants/export/template', methods=['GET'])
def export_template():
    output = io.BytesIO()
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = '参与名单模板'
    
    headers = ['姓名*', '手机号', '编号']
    ws.append(headers)
    
    for cell in ws[1]:
        cell.font = Font(bold=True)
        cell.alignment =Alignment(horizontal='center')
    
    ws.append(['张三', '13800138000', '001'])
    ws.append(['李四', '13900139000', '002'])
    
    ws.column_dimensions['A'].width = 15
    ws.column_dimensions['B'].width = 15
    ws.column_dimensions['C'].width = 10
    
    wb.save(output)
    output.seek(0)
    
    return send_file(
        output,
        as_attachment=True,
        download_name='参与名单模板.xlsx',
        mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    )

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
