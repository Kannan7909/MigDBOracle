define(['ojs/ojcore', 'knockout', 'jquery','appController','ojs/ojarraydataprovider', 'ojs/ojknockout',    
    "ojs/ojbutton", "ojs/ojmenu", "ojs/ojoption", "ojs/ojpopup", "ojs/ojformlayout",
    "ojs/ojselectsingle", "ojs/ojinputtext",  "ojs/ojinputnumber", 'ojs/ojvalidationgroup', "ojs/ojprogress-circle",
    "ojs/ojtable",  "ojs/ojcheckboxset", "ojs/ojmessages"
    ],
    function (oj, ko, $,app, ArrayDataProvider) {
        class RepairStatisticModel {
            constructor(args) {
                var self = this;
                self.DepName = args.DepName;

                self.token = ko.observable();

                self.currentCancelBehaviorOpt = ko.observable('icon');

                self.verifyAgentProgressValue = ko.observable(0);
                self.verifyDatabaseProgressValue = ko.observable(0)

                self.eatNonNumbers = (event) => {
                    let charCode = event.which ? event.which : event.keyCode;
                    let char = String.fromCharCode(charCode);
                    let replacedValue = char.replace(/[^0-9]/g, '');
                    if (char !== replacedValue) {
                        event.preventDefault();
                    }
                };

                self.dbnamesArray =  ko.observableArray([
                    { id: 1, label: 'ORACLE', value: 'ORACLE'},
                ]);

                self.dbTypesDp = new ArrayDataProvider(self.dbnamesArray, {
                    keyAttributes: 'value'
                });

                self.getVeridataToken = ()=>{
                    return $.ajax({
                        url: self.DepName() + "/getVeridataToken",
                        type: 'GET',
                        timeout: sessionStorage.getItem("timeInetrval"),
                        context: self,
                        error: function (xhr, textStatus, errorThrown) {
                            if (textStatus === 'timeout' || textStatus === 'error') {
                                console.error("❌ Token request failed:", textStatus, errorThrown);
                            }
                        }
                    });
                }

                self.initToken = () => {
                    if (self.token()) {
                        return Promise.resolve(self.token());
                    }

                    return self.getVeridataToken().then(function (data) {
                        const token = data.token || data;
                        self.token(token); 
                        return token;
                    })
                    .catch(function (err) {
                        console.error("❌ Failed to get token:", err);
                        return Promise.reject(err);
                    });
                };
                
                self.messages = ko.observableArray([]);
                self.messagesDataprovider = new ArrayDataProvider(self.messages, {
                   keyAttributes: 'id'
                });

                self.formatDateTime = function (isoDate) {
                    if (!isoDate) return '-';

                    const d = new Date(isoDate);

                    const day   = String(d.getDate()).padStart(2, "0");
                    const month = String(d.getMonth() + 1).padStart(2, "0");
                    const year  = d.getFullYear();

                    let hour = d.getHours();
                    const min = String(d.getMinutes()).padStart(2, "0");

                    const ampm = hour >= 12 ? "PM" : "AM";
                    hour = hour % 12 || 12; 
                    hour = String(hour).padStart(2, "0");

                    return `${day}/${month}/${year} ${hour}:${min} ${ampm}`;
                };

                self.calculateDuration = function (startTime, endTime) {
                    if (!startTime || !endTime) return '-';

                    const start = new Date(startTime);
                    const end   = new Date(endTime);

                    const diffMs = end - start; 
                    if (diffMs <= 0) return '0s';

                    const totalSeconds = Math.floor(diffMs / 1000);
                    const hours   = Math.floor(totalSeconds / 3600);
                    const minutes = Math.floor((totalSeconds % 3600) / 60);
                    const seconds = totalSeconds % 60;

                    if (hours > 0) return `${hours}h ${minutes}m`;
                    if (minutes > 0) return `${minutes}m ${seconds}s`;
                    return `${seconds}s`;
                };
                
                self.getRepairStatistics = ()=>{
                    const busyContext = oj.Context.getPageContext().getBusyContext();
                    busyContext.whenReady().then(() => {
                        let popup = document.getElementById('popup2');
                        if (popup) popup.open();
                        const fetchRepairStatistics = (token, retry = false) => {
                            return $.ajax({
                                url: self.DepName() + "/getVeridataRepairStatistics",
                                type: 'POST',
                                data: JSON.stringify({ token: token }),
                                contentType: 'application/json', 
                                dataType: 'json',
                                timeout: sessionStorage.getItem("timeInetrval"),
                                context: self
                            })
                            .then(function (response) {
                                console.log(response);   
                                const data = Array.isArray(response) ? response : [response];   
                                data.forEach(job => {
                                    job.startFormatted = self.formatDateTime(job.startTime);
                                    job.endFormatted = self.formatDateTime(job.endTime);
                                    job.runDurationCalculated = self.calculateDuration(job.startTime, job.endTime);
                                    job.processedComparePairs = 
                                        (job.comparePairsTotal || 0) - (job.comparePairsCancelled || 0);
                                });         
                                console.log(data);
                                                       
                                self.repairJobs(data)
                                if (popup) popup.close();
                            })
                            .catch(function (err) {
                                console.error("❌ Error in flow:", err);
                                if (err.status === 401 && !retry) {
                                    console.warn("⚠️ Token expired. Regenerating token and retrying...");
                                    self.token(null);
                                    return self.initToken()
                                        .then(newToken => fetchRepairStatistics(newToken, true))
                                        .catch(tokenErr => {
                                            console.error("❌ Failed to refresh token:", tokenErr);
                                        });
                                } else {
                                    console.error("❌ Request failed permanently:", err);
                                }
                                if (popup) popup.close();
                            });
                        }
                        self.initToken()
                            .then(token => fetchRepairStatistics(token))
                            .catch(err => {
                                console.error("❌ Failed to initialize token:", err);
                            });
                    })
                }

                self.repairJobs = ko.observableArray([]);
                self.repairJobsDataProvider = new ArrayDataProvider(self.repairJobs, {
                    keyAttributes: 'id'
                });

                
                self.connected = function () { 
                    if (sessionStorage.getItem("userName")==null) {
                        oj.Router.rootInstance.go('signin');
                    }
                    else{
                        app.onAppSuccess();    
                        self.getRepairStatistics();
                    }
                };
            }
        }
        return RepairStatisticModel;
    }
);
