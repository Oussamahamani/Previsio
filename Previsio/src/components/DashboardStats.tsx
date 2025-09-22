interface DashboardStatsProps {
  data: {
    suppliers: {
      total: number;
      atRisk: number;
      monitorClosely: number;
      watchNeeded: number;
      totalPotentialLossFormatted: string;
      highestRiskConfidence: number;
    };
    risks: {
      total: number;
      countriesAffected: number;
      riskTypesDetected: number;
      avgConfidence: number;
      highRisks: number;
      mediumRisks: number;
    };
  };
}

export default function DashboardStats({ data }: DashboardStatsProps) {
  const stats = [
    {
      title: 'Total Suppliers',
      value: data.suppliers.total.toLocaleString(),
      change: `${data.suppliers.atRisk} at risk`,
      changeType: data.suppliers.atRisk > 0 ? 'negative' : 'positive',
      icon: '🏭'
    },
    {
      title: 'Potential Loss',
      value: data.suppliers.totalPotentialLossFormatted,
      change: `${data.suppliers.monitorClosely} need monitoring`,
      changeType: 'negative',
      icon: '💰'
    },
    {
      title: 'Global Risks',
      value: data.risks.total.toLocaleString(),
      change: `${data.risks.countriesAffected} countries affected`,
      changeType: 'neutral',
      icon: '🌍'
    },
    {
      title: 'Risk Confidence',
      value: `${data.risks.avgConfidence}%`,
      change: `${data.risks.highRisks} high-risk events`,
      changeType: data.risks.highRisks > 0 ? 'negative' : 'positive',
      icon: '⚠️'
    }
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      {stats.map((stat, index) => (
        <div key={index} className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">{stat.title}</p>
              <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
            </div>
            <div className="text-2xl">{stat.icon}</div>
          </div>
          <div className="mt-4">
            <span
              className={`text-sm font-medium ${
                stat.changeType === 'positive'
                  ? 'text-green-600'
                  : stat.changeType === 'negative'
                  ? 'text-red-600'
                  : 'text-gray-600'
              }`}
            >
              {stat.change}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}