define(['knockout', 'ojs/ojcore', 'ojs/ojknockout', 'appController','ojs/ojtable', 'ojs/ojarraydataprovider', 
        'ojs/ojbutton', 'ojs/ojinputtext', 'ojs/ojlabel', 'ojs/ojformlayout', 'ojs/ojchart',
        'ojs/ojdialog', 'ojs/ojmessages', 'ojs/ojprogress-bar', 'ojs/ojnavigationlist',
        'ojs/ojselectsingle', 'ojs/ojlistview', 'ojs/ojmodule'],
function(ko, oj, ojknockout,app, ojtable, ArrayDataProvider) {
  
    
  class MigrationAssessmentViewModel {
    constructor(context) {
    const self = this;
    self.DepName = context.routerState.detail.dep_url;


    // UI state
    self.isConnecting = ko.observable(false);
    self.isAssessing = ko.observable();
    self.currentView = ko.observable('connection'); // connection, results, assessments
    self.currentAssessmentId = ko.observable(null);
    
    // Messages
    self.messages = ko.observableArray([]);
    
    // Assessment data
    self.assessmentResults = ko.observable(null);
    self.assessmentsList = ko.observableArray([]);
    self.databaseMetrics = ko.observableArray([]);
    self.featuresList = ko.observableArray([]);
    self.schemasList = ko.observableArray([]);
    self.blockersList = ko.observableArray([]);
    self.recommendations = ko.observable(null);
    
    // Data providers
    self.assessmentsDataProvider = new ArrayDataProvider(self.assessmentsList, {keyAttributes: 'assessment_id'});
    self.metricsDataProvider = new ArrayDataProvider(self.databaseMetrics, {keyAttributes: 'name'});
    self.featuresDataProvider = new ArrayDataProvider(self.featuresList, {keyAttributes: 'feature'});
    self.schemasDataProvider = new ArrayDataProvider(self.schemasList, {keyAttributes: 'schema'});
    self.blockersDataProvider = new ArrayDataProvider(self.blockersList, {keyAttributes: 'blocker'});
    
    // Chart data for compatibility
    self.compatibilityChartData = ko.observableArray([]);
    self.compatibilityDataProvider = new ArrayDataProvider(self.compatibilityChartData, {keyAttributes: 'id'});

    self.DBDet = ko.observableArray([]);
    self.currentDB = ko.observable();

    self.dbSuppInfo = ko.observableArray([]);
        self.CDBCheck = ko.observable();

        self.buttonStates = ko.observable(true);
        self.groupValid = ko.observable();
        self.OPError = ko.observableArray([]);

      function getDB() {
            self.DBDet([]);
            $.ajax({
                url: self.DepName() + "/dbdet",
                type: 'GET',
                dataType: 'json',
                timeout: sessionStorage.getItem("timeInetrval"),
                context: self,
                error: function (xhr, textStatus, errorThrown) {
                    if(textStatus == 'timeout' || textStatus == 'error'){
                        document.querySelector('#TimeoutSup').open();
                    }
                },
                success: function (data) {
                    for (var i = 0; i < data[0].length; i++) {
                        self.DBDet.push({'value' : data[0][i].dbname, 'label' : data[0][i].dbname});
                }
                self.DBDet.valueHasMutated();
                return self;
            }
            })
        }

        self.DBDetDP = new ArrayDataProvider(self.DBDet, { keyAttributes: 'value' });
    

           self.dberr = ko.observable();
        self.CancelBehaviorOpt = ko.observable('icon');
        
        self.DBParam = ko.observable();
        self.getSuppLog = function(event,data)  {
            if(self.currentDB()){
            //self.connected();
            document.querySelector('#SuppLogDialog').open();
            self.dbSuppInfo([]);
            self.CDBCheck('');
            $.ajax({
                url: self.DepName() + "/supplog",
                type: 'POST',
                dataType: 'json',
                data: JSON.stringify({
                    dbname : self.currentDB()
                }),
                timeout: sessionStorage.getItem("timeInetrval"),
                context: self,
                error: function (xhr, textStatus, errorThrown) {
                    if(textStatus == 'timeout' || textStatus == 'error'){
                        //console.log(textStatus)
                        document.querySelector('#SuppLogDialog').close();
                    }
                        self.addMessage('Connection is not heathly', 'error');
                        document.querySelector('#TimeoutSup').open();
                },
                success: function (data) {
                    self.OPError([]);
                    if(data[0].includes("ORA-")){
                        self.OPError(data[0]);
                        document.querySelector('#SuppLogDialog').close();
                        document.querySelector('#ErrorLoad').open();
                    }else{
                        for (var i = 0; i < data[0].length; i++) {
                            self.dbSuppInfo.push({ 'LogMode': data[0][i].log_mode, 'SuppLog': data[0][i].supplemental_log_data_min, 'SuppLogPK': data[0][i].supplemental_log_data_pk, 'SuppLogUI': data[0][i].supplemental_log_data_ui, 'SuppLogFK': data[0][i].supplemental_log_data_fk, 'SuppLogAll': data[0][i].supplemental_log_data_all, 'DBUnique': data[0][i].db_unique_name, 'FL': data[0][i].force_logging ,'DB_Param' : data[0][i].value });
                         }
                         self.CDBCheck(data[1]);
                             document.querySelector('#SuppLogDialog').close();
                           self.addMessage('Connection is  heathly', 'confirmation');
                          self.isAssessing(false);

                             return self;
                    }
                    
                }
            })
        }
        }

        self.dbsupplogDP = new ArrayDataProvider(self.dbSuppInfo, { keyAttributes: 'DBUnique' });

          self.supplogcolumnArray = [
            
                {
            headerText: 'DB Name ',
            field: 'DBUnique'
        },    
        {
            headerText: 'Minimum SupplementalLog ',
            field: 'SuppLog'
        },
        {
            headerText: 'Log Mode ',
            field: 'LogMode'
        },
        {
            headerText: 'FORCE LOGGING ',
            field: 'FL'
        },
        {
            headerText: 'ENABLE_GOLDENGATE_REPLICATION ',
            field: 'DB_Param'
        },
        {
            headerText: 'PrimaryKey Log',
            field: 'SuppLogPK'
        },
        {
            headerText: 'Unique Index Log ',
            field: 'SuppLogUI'
        },
        {
            headerText: 'ForeignKey Log ',
            field: 'SuppLogFK'
        },
        {
            headerText: 'All Column Log ',
            field: 'SuppLogAll'
        }

        ];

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
  
 
    

                self.context = context;
                // Create a child router with one default path
                self.router = self.context.parentRouter;



                self.addAutoILProcOKClose = function(){
                    self.router.go({ path: 'AssessMon' , params: { LoadName: self.LoadName() } });
                }
 

    // Run Assessment
    self.runAssessment = function() {
        $.ajax({
        url: self.DepName() + "/run-assessment",
        type: 'POST',
        data: JSON.stringify({
          dbName : self.currentDB()
        }),
        dataType: 'json',
        contentType: 'application/json',
        timeout: sessionStorage.getItem("timeInterval") || 60000,
        context: self,
        error: function (xhr, textStatus, errorThrown) {
          if(textStatus == 'timeout' || textStatus == 'error'){
            document.querySelector('#TimeoutSup').open();
          }
          self.addMessage('✗ Assessment failed: ' + errorThrown, 'error');
          self.isAssessing(true);
        },
        success: function (data) {
          if (data.success) {
               self.addMessage('Creating Assessment Job for ' + self.currentDB() + ' with JobID ' + data.assessment_id , 'confirmation');
               self.router.go({ path: 'DBAssessMon' , params: { AssessmentID : data.assessment_id} });
          }
          else{
            self.addMessage('Assessment JobID creation failed for ' + self.currentDB() + ' with ' + data.error , 'error');
          }
          return self;
        }
      });
    };
    

  


 self.connected = function () {
            app.onAppSuccess();
            getDB() ;
            self.isAssessing(true);
        };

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