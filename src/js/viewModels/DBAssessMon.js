define(['knockout', 'ojs/ojcore', 'ojs/ojknockout', 'appController','ojs/ojtable', 'ojs/ojarraydataprovider','oj-c/card-view',
        'ojs/ojbutton', 'ojs/ojinputtext', 'ojs/ojlabel', 'ojs/ojformlayout', 'ojs/ojchart',
        'ojs/ojdialog', 'ojs/ojmessages', 'ojs/ojprogress-bar', 'ojs/ojnavigationlist',
        'ojs/ojselectsingle', 'ojs/ojlistview', 'ojs/ojmodule'],
function(ko, oj, ojknockout,app, ojtable, ArrayDataProvider) {
  
    
  class MigrationAssessmentViewModel {
    constructor(context) {
    const self = this;
    
    
     self.DepName =  context.routerState.detail.dep_url;
     self.AssessmentID = ko.observable(context.params.AssessmentID);     

         self.assessmentResults = ko.observable(null);
    self.assessmentsList = ko.observableArray([]);
    self.databaseMetrics = ko.observableArray([]);
    self.featuresList = ko.observableArray([]);
    self.schemasList = ko.observableArray([]);
    self.blockersList = ko.observableArray([]);
    self.recommendations = ko.observableArray([]);
     self.compatibilityChartData = ko.observableArray([]);
      self.sourceMetrics = ko.observableArray([]);
      self.requirements = ko.observableArray([]);
      self.avgCpuPct  = ko.observable();
      self.peakCpuPct  = ko.observable();
      self.requiredVcpus  = ko.observable();
      self.requiredMemory = ko.observable();
      self.peakIops = ko.observable();
      self.effectiveCores = ko.observable();
      self.storageTypeNeeded = ko.observable();
      self.recommendedCores = ko.observable();
      self.tablespaceMetrics = ko.observableArray();
       // UI state
    self.currentView = ko.observable('connection'); // connection, results, assessments
    self.currentAssessmentId = ko.observable(null);
    
    // Messages
    self.messages = ko.observableArray([]);
    self.kpiData = ko.observableArray([]);
var monAll;
     monAll = setInterval(self.monAssessment, 25000);
     self.CancelBehaviorOpt = ko.observable('icon');
         // Add message
    self.addMessage = function(message, severity) {
      const msg = {
        severity: severity,
        summary: message,
        detail: '',
        autoTimeout: 5000
      };
      self.messages.push(msg);
      
      setTimeout(() => {
        self.messages.remove(msg);
      }, 5000);
    };
  
     
    self.monAssessment = function () {
      self.currentView("connection");
      $.ajax({
        url: self.DepName() + "/mon-assessment",
        type: "POST",
        data: JSON.stringify({
          AssessmentID: self.AssessmentID()
        }),
        dataType: "json",
        contentType: "application/json",
        timeout: sessionStorage.getItem("timeInterval") || 60000,
        context: self,

        error: function (xhr, textStatus, errorThrown) {
          if (textStatus === "timeout" || textStatus === "error") {
            document.querySelector("#TimeoutSup").open();
          }
          self.addMessage("✗ Assessment failed: " + errorThrown, "error");
        },

        success: function (data) {
          // console.log(data);
          
          self.databaseMetrics.removeAll();
          self.databaseMetrics.push(
            { label: "Database Size (GB)", value: data[0].size_gb },
            { label: "Character Set", value: data[0].character_set },
            { label: "Total Schemas", value: data[0].schema_count },
            { label: "Total Tables", value: data[0].table_count },
            { label: "Total Indexes", value: data[0].index_count },
            { label: "Procedures", value: data[0].procedures },
            { label: "Functions", value: data[0].functions },
            { label: "Packages", value: data[0].packages }
          );

          self.tablespaceMetrics.removeAll();
          self.tablespaceMetrics(data[0]['tablespaces']['tablespaces']|| []);

          self.featuresList.removeAll();
          const features = data[1] || [];
          self.featuresList(features);

          const compatible = features.filter(f => f.status === "Compatible").length;
          const modified   = features.filter(f => f.status === "Modified").length;
          const notUsed    = features.filter(f => f.status === "Not Used").length;
          const errors     = features.filter(f => f.status === "Error").length;

          // self.compatibilityChartData.removeAll();
          self.compatibilityChartData([
            { id: 1, series: "Compatible", group: "Compatibility", value: compatible },
            { id: 2, series: "Modified", group: "Compatibility",   value: modified },
            { id: 3, series: "Not Used", group: "Compatibility",   value: notUsed },
            { id: 4, series: "Errors", group: "Compatibility",     value: errors }
          ]);
          
          self.schemasList.removeAll();
          self.schemasList(data[2] || []);

          self.blockersList.removeAll();
          self.blockersList(data[3] || []);

          self.sourceMetrics(data[4].source_metrics || {});
          self.requirements(data[4].requirements || {});
          self.recommendations(data[4].recommendations || {});

          self.avgCpuPct(self.sourceMetrics().avg_cpu_percent || 0);
          self.peakCpuPct(self.sourceMetrics().peak_cpu_percent || 0);
          self.requiredVcpus(self.requirements().required_vcpus || 0);
          self.requiredMemory(self.requirements().required_memory_gb || 0);
          self.peakIops(self.sourceMetrics().peak_total_iops || 0);
          self.effectiveCores(data[4].cpu_analysis['peak_effective_cores']||0);
          self.recommendedCores(data[4].cpu_analysis['recommended_cores_with_buffer']||0);
          self.storageTypeNeeded(data[4].storage['type']||0);

          // self.kpiData.removeAll();
          self.kpiData([
            {
              id: 1,
              value: data[0].size_gb,
              label: "Database Size (GB)",
              styleClass: "kpi-blue"
            },
            {
              id: 2,
              value: data[0].schema_count,
              label: "Schemas",
              styleClass: "kpi-pink"
            },
            {
              id: 3,
              value: self.avgCpuPct(),
              label: "Avg CPU %",
              styleClass: "kpi-cyan"
            },
            {
              id: 4,
              value: self.peakCpuPct(),
              label: "Peak CPU %",
              styleClass: "kpi-blue"
            },
            {
              id: 5,
              value: self.requiredVcpus(),
              label: "Required vCPUs",
              styleClass: "kpi-blue"
            },
            {
              id: 6,
              value: self.requiredMemory(),
              label: "Required Memory (GB)",
              styleClass: "kpi-green"
            },
            {
              id: 7,
              value: self.peakIops(),
              label: "Peak IOPS",
              styleClass: "kpi-blue"
            },
            {
              id: 8,
              value: self.effectiveCores(),
              label: "Effective CPU Cores",
              styleClass: "kpi-blue"
            },
                        {
              id: 9,
              value: self.storageTypeNeeded(),
              label: "Storage Type",
              styleClass: "kpi-blue"
            },
                        {
              id: 10,
              value: self.recommendedCores(),
              label: "Recommended Cores",
              styleClass: "kpi-blue"
            }
          ]);

          self.addMessage("✓ Assessment completed successfully!", "confirmation");
          self.currentView("results");
          console.log(  data[0]['tablespaces']['tablespaces'])
          return self;
        }
      });
    };






 
    
    // Assessment data

    
    // Data providers
    self.assessmentsDataProvider = new ArrayDataProvider(self.assessmentsList, {keyAttributes: 'assessment_id'});
    self.metricsDataProvider = new ArrayDataProvider(self.databaseMetrics, {keyAttributes: 'name'});
    self.featuresDataProvider = new ArrayDataProvider(self.featuresList, {keyAttributes: 'feature'});
    self.schemasDataProvider = new ArrayDataProvider(self.schemasList, {keyAttributes: 'schema'});
    self.blockersDataProvider = new ArrayDataProvider(self.blockersList, {keyAttributes: 'blocker'});

    self.kpiDP = new ArrayDataProvider(self.kpiData, {  keyAttributes: 'id'});
    self.tablespaceDP = new ArrayDataProvider(self.tablespaceMetrics, {  keyAttributes: 'tablespace'});
    
    // Chart data for compatibility
   
    self.compatibilityDataProvider = new ArrayDataProvider(self.compatibilityChartData, {
      keyAttributes: 'id'
    });


      
        self.recommendedRdsDP = new ArrayDataProvider(self.recommendations, {keyAttributes: 'instance_class'});
      // Recommendations
 
         self.columns = [
  { headerText: "Attribute", field: "label" },
  { headerText: "Value", field: "value" }
];
  
    
    
    self.costSummaryDP = new ArrayDataProvider(self.recommendations, { keyAttributes: "label" });

    self.assesmentList = ko.observableArray()
    // Load all assessments
    self.loadAssessments = function() {
      self.assessmentsList.removeAll();
      
      $.ajax({
        url: self.DepName() + "/assessments",
        type: 'GET',
        dataType: 'json',
        timeout: sessionStorage.getItem("timeInterval") || 30000,
        context: self,
        error: function (xhr, textStatus, errorThrown) {
          if(textStatus == 'timeout' || textStatus == 'error'){
            document.querySelector('#TimeoutSup').open();
          }
        },
        success: function (data) {
          for (var i = 0; i < data.assessments.length; i++) {
            self.assessmentsList.push(data.assessments[i]);
            self.assesmentList.push({
              value: data.assessments[i][0], label: data.assessments[i][0]
            })
          }          
          self.assessmentsList.valueHasMutated();
          self.currentView('assessments');
          self.addMessage('Loaded ' + data.total + ' assessments', 'info');
          return self;
        }
      });
    };
    self.assesmentListDP = new ArrayDataProvider(self.assesmentList, {
        keyAttributes: 'value'
    });

    self.assessmentChangeActionHandler = ()=>{
      self.monAssessment();
    }
    // Load specific assessment
    self.loadAssessment = function(event, data) {
      const assessmentId = data.data.assessment_id;
      
      $.ajax({
        url: self.DepName() + "/assessments/" + assessmentId,
        type: 'GET',
        dataType: 'json',
        timeout: sessionStorage.getItem("timeInterval") || 30000,
        context: self,
        error: function (xhr, textStatus, errorThrown) {
          if(textStatus == 'timeout' || textStatus == 'error'){
            document.querySelector('#TimeoutSup').open();
          }
        },
        success: function (data) {
          self.currentAssessmentId(data.assessment_id);
          self.assessmentResults(data.results);
          self.processAssessmentResults(data.results);
          self.currentView('results');
          return self;
        }
      });
    };
    
    // Delete assessment
    self.deleteAssessment = function(assessmentId) {
      if (!confirm('Are you sure you want to delete this assessment?')) {
        return;
      }
      
      $.ajax({
        url: self.DepName() + "/assessments/" + assessmentId,
        type: 'DELETE',
        dataType: 'json',
        timeout: sessionStorage.getItem("timeInterval") || 30000,
        context: self,
        error: function (xhr, textStatus, errorThrown) {
          if(textStatus == 'timeout' || textStatus == 'error'){
            document.querySelector('#TimeoutSup').open();
          }
        },
        success: function (data) {
          self.addMessage('Assessment deleted successfully', 'confirmation');
          self.loadAssessments();
          return self;
        }
      });
    };
    
    // Get feature compatibility details
    self.getFeatureCompatibility = function() {
      if (!self.currentAssessmentId()) {
        self.addMessage('No assessment loaded', 'warning');
        return;
      }
      
      $.ajax({
        url: self.DepName() + "/assessments/" + self.currentAssessmentId() + "/features",
        type: 'GET',
        dataType: 'json',
        timeout: sessionStorage.getItem("timeInterval") || 30000,
        context: self,
        error: function (xhr, textStatus, errorThrown) {
          if(textStatus == 'timeout' || textStatus == 'error'){
            document.querySelector('#TimeoutSup').open();
          }
        },
        success: function (data) {
          console.log('Feature Compatibility Analysis:', data);
          self.addMessage('Compatible: ' + data.feature_analysis.compatible.count + 
                         ', Modified: ' + data.feature_analysis.requires_modification.count, 'info');
          return self;
        }
      });
    };
    
    // Get database metrics details
    self.getDatabaseMetrics = function() {
      if (!self.currentAssessmentId()) {
        self.addMessage('No assessment loaded', 'warning');
        return;
      }
      
      $.ajax({
        url: self.DepName() + "/assessments/" + self.currentAssessmentId() + "/metrics",
        type: 'GET',
        dataType: 'json',
        timeout: sessionStorage.getItem("timeInterval") || 30000,
        context: self,
        error: function (xhr, textStatus, errorThrown) {
          if(textStatus == 'timeout' || textStatus == 'error'){
            
            document.querySelector('#TimeoutSup').open();
          }
        },
        success: function (data) {
          console.log('Database Metrics:', data);
          self.addMessage('Estimated Cost: $' + data.metrics.estimated_cost + '/month', 'info');
          return self;
        }
      });
    };
    
    // Export to JSON
    self.exportJSON = function() {
      if (!self.currentAssessmentId()) {
        self.addMessage('No assessment to export', 'warning');
        return;
      }
      
      const url = self.DepName() + "/export-json/" + self.currentAssessmentId();
      window.open(url, '_blank');
      self.addMessage('Downloading JSON report...', 'info');
    };
    
    // Export to Excel
    self.exportExcel = function() {
      if (!self.currentAssessmentId()) {
        self.addMessage('No assessment to export', 'warning');
        return;
      }
      
      const url = self.DepName() + "/export-excel/" + self.currentAssessmentId();
      window.open(url, '_blank');
      self.addMessage('Downloading Excel report...', 'info');
    };
    
    // Validate connection form
    self.validateConnectionForm = function() {
      if (!self.sourceDbHost() || !self.sourceDbServiceName() || 
          !self.sourceDbUsername() || !self.sourceDbPassword()) {
        self.addMessage('Please fill in all required fields', 'warning');
        return false;
      }
      return true;
    };
    
    // Navigation
    self.showConnectionForm = function() {
      self.currentView('connection');
    };
    
    self.showResults = function() {
      if (!self.assessmentResults()) {
        self.addMessage('No assessment results available', 'warning');
        return;
      }
      self.currentView('results');
    };
    
    self.showAssessmentsList = function() {
      self.loadAssessments();
    };
    
    // Computed observables
    self.hasResults = ko.computed(function() {
      return self.assessmentResults() !== null;
    });
    
    self.hasBlockers = ko.computed(function() {
      return self.blockersList().length > 0;
    });
    
    self.estimatedCost = ko.computed(function() {
      const rec = self.recommendations();
      return rec ? '$' + rec.estimated_monthly_cost : 'N/A';
    });
    
    self.recommendedInstance = ko.computed(function() {
      const rec = self.recommendations();
      return rec ? rec.instance_type : 'N/A';
    });
    
    // Format numbers
    self.formatNumber = function(num) {
      return num ? num.toLocaleString() : '0';
    };
    
    // Get status badge color
    self.getStatusColor = function(status) {
      switch(status) {
        case 'Compatible': return 'success';
        case 'Modified': return 'warning';
        case 'Not Used': return 'info';
        case 'Error': return 'danger';
        default: return 'neutral';
      }
    };
    
  
  


 self.connected = function () {
          if (sessionStorage.getItem("userName") == null) {
          self.router.go('signin');
        }
        else {
          app.onAppSuccess();
          if(self.AssessmentID()){           
            self.currentView('analyzing')
            self.monAssessment();
          }
          self.loadAssessments(); 
        };
      }

        /**
         * Optional ViewModel method invoked after the View is disconnected from the DOM.
         */
        self.disconnected = function () {
            // Implement if needed

        };

        /**
         * Optional ViewModel method invoked after transition to the new View is complete.
         * That includes any possible animation between the old and the new View.
         */
        self.transitionCompleted = function () {
            // Implement if needed

        };

  }
}
  
  return MigrationAssessmentViewModel;
});