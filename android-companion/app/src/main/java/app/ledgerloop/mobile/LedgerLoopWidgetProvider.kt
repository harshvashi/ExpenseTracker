package app.ledgerloop.mobile

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews

class LedgerLoopWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        for (appWidgetId in appWidgetIds) {
            updateSingleWidget(context, appWidgetManager, appWidgetId)
        }
    }

    companion object {
        const val PREFS_NAME = "ledgerloop_widget_prefs"

        fun updateAllWidgets(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            val component = ComponentName(context, LedgerLoopWidgetProvider::class.java)
            val ids = manager.getAppWidgetIds(component)
            for (id in ids) {
                updateSingleWidget(context, manager, id)
            }
        }

        private fun updateSingleWidget(
            context: Context,
            appWidgetManager: AppWidgetManager,
            appWidgetId: Int
        ) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val checkins = prefs.getInt("todayCheckins", 0).coerceIn(0, 3)
            val streak = prefs.getInt("streak", 0)
            val monthSpent = prefs.getString("monthSpent", "$0") ?: "$0"

            val views = RemoteViews(context.packageName, R.layout.widget_ledgerloop)
            views.setTextViewText(R.id.widget_status, "${streak}d streak · $checkins/3 check-ins")
            views.setTextViewText(R.id.widget_spent, monthSpent)

            val openIntent = Intent(context, MainActivity::class.java)
            val openPending = PendingIntent.getActivity(
                context,
                100,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_root, openPending)

            val expenseIntent = Intent(context, MainActivity::class.java).apply {
                putExtra("quick", "expense")
            }
            val expensePending = PendingIntent.getActivity(
                context,
                101,
                expenseIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_add_expense_btn, expensePending)

            val habitsIntent = Intent(context, MainActivity::class.java).apply {
                putExtra("quick", "habits")
            }
            val habitsPending = PendingIntent.getActivity(
                context,
                102,
                habitsIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_habits_btn, habitsPending)

            appWidgetManager.updateAppWidget(appWidgetId, views)
        }
    }
}
