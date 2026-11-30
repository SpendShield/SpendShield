import express from 'express';
import db from '../config/db.js';
import { authMiddleware } from '../middleware/authMiddleware.js';

const router = express.Router();

// Protect ALL expense routes with authMiddleware
router.use(authMiddleware);

// -------------------------------------------------------------
// GET /api/expenses
// Returns logged-in user's expenses sorted by expense_date DESC,
// plus a summary object with monthlyExpenseTotal (current month)
// and categoryTotals ([{ category, total }]).
// -------------------------------------------------------------
router.get('/', (req, res) => {
  try {
    const userId = req.user.id;
    const rows = db
      .prepare('SELECT * FROM expenses WHERE user_id = ? ORDER BY expense_date DESC, id DESC')
      .all(userId);

    const formattedExpenses = rows.map((r) => ({
      ...r,
      amount: Number(r.amount),
    }));

    // Current month prefix (YYYY-MM)
    const currentMonthPrefix = new Date().toISOString().slice(0, 7);

    let monthlyExpenseTotal = 0;
    const catMap = {};

    formattedExpenses.forEach((e) => {
      if (e.expense_date && e.expense_date.startsWith(currentMonthPrefix)) {
        monthlyExpenseTotal += e.amount;
        const cat = e.category || 'Other';
        catMap[cat] = (catMap[cat] || 0) + e.amount;
      }
    });

    // If there are no current month expenses, also populate category breakdown
    // across all expenses so charts and breakdowns have meaningful data
    if (Object.keys(catMap).length === 0 && formattedExpenses.length > 0) {
      formattedExpenses.forEach((e) => {
        const cat = e.category || 'Other';
        catMap[cat] = (catMap[cat] || 0) + e.amount;
      });
    }

    const categoryTotals = Object.entries(catMap)
      .map(([category, total]) => ({
        category,
        name: category,
        total: Number(total.toFixed(2)),
        amount: Number(total.toFixed(2)),
      }))
      .sort((a, b) => b.total - a.total);

    const summary = {
      monthlyExpenseTotal: Number(monthlyExpenseTotal.toFixed(2)),
      categoryTotals,
      totalCount: formattedExpenses.length,
      currentMonth: currentMonthPrefix,
    };

    res.json({
      expenses: formattedExpenses,
      summary,
      monthlyExpenseTotal: summary.monthlyExpenseTotal,
      categoryTotals,
    });
  } catch (err) {
    console.error('Error fetching expenses:', err);
    res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// GET /api/expenses/:id
// Returns single expense owned by the logged-in user
// -------------------------------------------------------------
router.get('/:id', (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const expense = db
      .prepare('SELECT * FROM expenses WHERE id = ? AND user_id = ?')
      .get(id, userId);

    if (!expense) {
      return res.status(404).json({ error: 'Expense not found' });
    }

    res.json({
      ...expense,
      amount: Number(expense.amount),
    });
  } catch (err) {
    console.error('Error fetching expense by id:', err);
    res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// POST /api/expenses
// Creates a new expense (title, amount, category, expense_date, notes)
// -------------------------------------------------------------
router.post('/', (req, res) => {
  try {
    const userId = req.user.id;
    const {
      title,
      amount,
      category = 'Other',
      expense_date,
      notes = '',
    } = req.body;

    if (!title || title.trim() === '' || amount === undefined || amount === null) {
      return res.status(400).json({ error: 'title and numeric amount are required.' });
    }

    const numericAmount = Number(amount);
    if (isNaN(numericAmount) || numericAmount < 0) {
      return res.status(400).json({ error: 'amount must be a valid non-negative number.' });
    }

    const dateStr =
      expense_date && expense_date.trim() !== ''
        ? expense_date.trim()
        : new Date().toISOString().split('T')[0];

    const stmt = db.prepare(`
      INSERT INTO expenses (user_id, title, amount, category, expense_date, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      userId,
      title.trim(),
      numericAmount,
      (category && category.trim()) || 'Other',
      dateStr,
      (notes && notes.trim()) || '',
      new Date().toISOString()
    );

    const created = db
      .prepare('SELECT * FROM expenses WHERE id = ? AND user_id = ?')
      .get(result.lastInsertRowid, userId);

    res.status(201).json({
      ...created,
      amount: Number(created.amount),
    });
  } catch (err) {
    console.error('Error creating expense:', err);
    res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// PUT /api/expenses/:id
// Updates an expense owned by the logged-in user
// -------------------------------------------------------------
router.put('/:id', (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const existing = db
      .prepare('SELECT * FROM expenses WHERE id = ? AND user_id = ?')
      .get(id, userId);

    if (!existing) {
      return res.status(404).json({ error: 'Expense not found' });
    }

    const { title, amount, category, expense_date, notes } = req.body;

    const updatedTitle = title !== undefined ? title.trim() : existing.title;
    const updatedAmount =
      amount !== undefined ? Number(amount) : Number(existing.amount);
    const updatedCategory =
      category !== undefined ? category.trim() : existing.category;
    const updatedDate =
      expense_date !== undefined ? expense_date.trim() : existing.expense_date;
    const updatedNotes =
      notes !== undefined ? (notes ? notes.trim() : '') : existing.notes;

    db.prepare(`
      UPDATE expenses
      SET title = ?, amount = ?, category = ?, expense_date = ?, notes = ?
      WHERE id = ? AND user_id = ?
    `).run(
      updatedTitle,
      updatedAmount,
      updatedCategory,
      updatedDate,
      updatedNotes,
      id,
      userId
    );

    const updated = db
      .prepare('SELECT * FROM expenses WHERE id = ? AND user_id = ?')
      .get(id, userId);

    res.json({
      ...updated,
      amount: Number(updated.amount),
    });
  } catch (err) {
    console.error('Error updating expense:', err);
    res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// DELETE /api/expenses/:id
// Deletes an expense owned by the logged-in user
// -------------------------------------------------------------
router.delete('/:id', (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const stmt = db.prepare('DELETE FROM expenses WHERE id = ? AND user_id = ?');
    const result = stmt.run(id, userId);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Expense not found' });
    }

    res.json({
      success: true,
      message: 'Expense deleted successfully',
      id: Number(id),
    });
  } catch (err) {
    console.error('Error deleting expense:', err);
    res.status(500).json({ error: err.message });
  }
});

export default router;